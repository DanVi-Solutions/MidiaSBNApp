import { env } from "../../config/env.js";
import { isAdmin } from "../../shared/auth/roles.js";
import { AppError } from "../../shared/errors/AppError.js";
import { CALENDAR_EVENTS_SCOPE, buildCalendarEvent, googleCalendarClient } from "./google-calendar.client.js";
import {
  decryptSecret,
  encryptSecret,
  signOAuthState,
  verifyOAuthState,
} from "./google-calendar.crypto.js";
import { googleCalendarRepository } from "./google-calendar.repository.js";

const TOKEN_REFRESH_BUFFER_MS = 60 * 1000;
const NOT_CONFIGURED_MESSAGE = "A integração com o Google Agenda ainda não está configurada no servidor";

function allowedOrigins() {
  return String(env.CORS_ORIGIN || "")
    .split(",")
    .map((origin) => origin.trim())
    .filter(Boolean);
}

function defaultReturnUrl() {
  if (env.GOOGLE_CALENDAR_APP_RETURN_URL) {
    return env.GOOGLE_CALENDAR_APP_RETURN_URL;
  }
  const firstOrigin = allowedOrigins()[0] || "http://localhost:3000";
  return `${firstOrigin.replace(/\/$/, "")}/profile`;
}

function resolveSafeReturnUrl(returnTo) {
  const fallback = defaultReturnUrl();
  if (!returnTo) return fallback;

  try {
    const parsed = new URL(returnTo);
    const origins = new Set(allowedOrigins());
    if (origins.has(parsed.origin)) {
      return parsed.toString();
    }
  } catch {
    // Ignore malformed returnTo and use default
  }
  return fallback;
}

function withQueryStatus(baseUrl, status) {
  const url = new URL(baseUrl);
  url.searchParams.set("googleCalendar", status);
  return url.toString();
}

function assertNonAdmin(auth) {
  if (isAdmin(auth)) {
    throw AppError.forbidden("Administradores e desenvolvedores não participam de escalas");
  }
}

export function createGoogleCalendarService({
  repository = googleCalendarRepository,
  client = googleCalendarClient,
} = {}) {
  async function safely(label, task) {
    if (!client.isConfigured()) return;
    try {
      await task();
    } catch (error) {
      console.error(`Falha na sincronização com Google Agenda (${label})`, error);
    }
  }

  async function getValidAccessToken(connection) {
    if (!connection) return null;

    const expiresAtMs = connection.tokenExpiresAt ? new Date(connection.tokenExpiresAt).getTime() : 0;
    if (
      connection.accessTokenEncrypted &&
      expiresAtMs > Date.now() + TOKEN_REFRESH_BUFFER_MS
    ) {
      try {
        return decryptSecret(connection.accessTokenEncrypted);
      } catch {
        // Fall through to refresh token
      }
    }

    if (!connection.refreshTokenEncrypted) return null;

    const refreshToken = decryptSecret(connection.refreshTokenEncrypted);
    try {
      const refreshed = await client.refreshAccessToken(refreshToken);
      await repository.updateConnection(connection.credentialId, {
        accessTokenEncrypted: encryptSecret(refreshed.accessToken),
        tokenExpiresAt: refreshed.expiresAt,
      });
      return refreshed.accessToken;
    } catch (error) {
      if (error?.revoked) {
        await repository.updateConnection(connection.credentialId, {
          enabled: false,
          accessTokenEncrypted: null,
          tokenExpiresAt: null,
        });
        return null;
      }
      throw error;
    }
  }

  async function syncLoadedAssignment(assignment, connection) {
    if (
      !assignment ||
      !assignment.confirmedAt ||
      assignment.changeStatus === "DECLINED" ||
      !assignment.schedule?.published ||
      !connection?.enabled
    ) {
      return;
    }

    const accessToken = await getValidAccessToken(connection);
    if (!accessToken) return;

    const calendarId = connection.calendarId || "primary";
    const event = buildCalendarEvent(assignment.schedule);

    if (assignment.googleCalendarEventId) {
      const updated = await client.updateEvent({
        accessToken,
        calendarId,
        eventId: assignment.googleCalendarEventId,
        event,
      });
      if (!updated?.notFound) {
        return;
      }
    }

    const created = await client.createEvent({ accessToken, calendarId, event });
    if (created?.id) {
      await repository.setAssignmentEventId(assignment.id, created.id);
    }
  }

  async function syncAssignmentSafely(assignmentId) {
    await safely("sync-assignment", async () => {
      const assignment = await repository.findAssignmentForSync(assignmentId);
      if (!assignment) return;
      const connection = await repository.findConnection(assignment.credentialId);
      await syncLoadedAssignment(assignment, connection);
    });
  }

  async function syncScheduleAssignmentSafely(scheduleId, credentialId) {
    await safely("sync-schedule-assignment", async () => {
      const assignment = await repository.findAssignmentByScheduleAndCredential(scheduleId, credentialId);
      if (!assignment) return;
      const connection = await repository.findConnection(credentialId);
      await syncLoadedAssignment(assignment, connection);
    });
  }

  async function syncUpcomingConfirmedSafely(credentialId) {
    await safely("sync-upcoming-confirmed", async () => {
      const connection = await repository.findConnection(credentialId);
      if (!connection?.enabled) return;

      const assignments = await repository.listUpcomingConfirmedUnsynced(credentialId, new Date());
      for (const assignment of assignments) {
        const currentConnection = await repository.findConnection(credentialId);
        if (!currentConnection?.enabled) break;
        await syncLoadedAssignment(assignment, currentConnection);
      }
    });
  }

  async function removeLoadedAssignmentEvent(assignment) {
    if (!assignment?.googleCalendarEventId) return;

    const connection = await repository.findConnection(assignment.credentialId);
    if (connection) {
      const accessToken = await getValidAccessToken(connection);
      if (accessToken) {
        await client.deleteEvent({
          accessToken,
          calendarId: connection.calendarId || "primary",
          eventId: assignment.googleCalendarEventId,
        });
      }
    }

    await repository.setAssignmentEventId(assignment.id, null);
  }

  async function removeAssignmentEventSafely(assignmentId) {
    await safely("remove-assignment-event", async () => {
      const assignment = await repository.findAssignmentForSync(assignmentId);
      await removeLoadedAssignmentEvent(assignment);
    });
  }

  async function removeScheduleAssignmentEventSafely(scheduleId, credentialId) {
    await safely("remove-schedule-assignment-event", async () => {
      const assignment = await repository.findAssignmentByScheduleAndCredential(scheduleId, credentialId);
      await removeLoadedAssignmentEvent(assignment);
    });
  }

  async function removeScheduleEventsSafely(scheduleId) {
    await safely("remove-schedule-events", async () => {
      const assignments = await repository.findSyncedAssignmentsOfSchedule(scheduleId);
      for (const assignment of assignments) {
        await removeLoadedAssignmentEvent(assignment);
      }
    });
  }

  async function updateScheduleEventsSafely(scheduleId) {
    await safely("update-schedule-events", async () => {
      const assignments = await repository.findSyncedAssignmentsOfSchedule(scheduleId);
      for (const assignment of assignments) {
        const connection = await repository.findConnection(assignment.credentialId);
        await syncLoadedAssignment(assignment, connection);
      }
    });
  }

  return {
    async getStatus(auth) {
      if (isAdmin(auth) || !client.isConfigured()) {
        return {
          configured: false,
          connected: false,
          enabled: false,
          googleEmail: null,
        };
      }

      const connection = await repository.findConnection(auth.id);
      if (!connection) {
        return {
          configured: true,
          connected: false,
          enabled: false,
          googleEmail: null,
        };
      }

      return {
        configured: true,
        connected: true,
        enabled: connection.enabled,
        googleEmail: connection.googleEmail ?? null,
      };
    },

    async createAuthUrl(auth, { returnTo } = {}) {
      assertNonAdmin(auth);
      if (!client.isConfigured()) {
        throw AppError.serviceUnavailable(NOT_CONFIGURED_MESSAGE);
      }

      const safeReturnTo = resolveSafeReturnUrl(returnTo);
      const state = await signOAuthState({
        credentialId: auth.id,
        returnTo: safeReturnTo,
      });

      return { url: client.buildAuthUrl({ state }) };
    },

    async handleCallback({ code, state, error }) {
      let verified;
      try {
        verified = await verifyOAuthState(state);
      } catch {
        return { redirectUrl: withQueryStatus(defaultReturnUrl(), "error") };
      }

      const returnUrl = resolveSafeReturnUrl(verified.returnTo);

      if (error || !code) {
        return { redirectUrl: withQueryStatus(returnUrl, error ? "cancelled" : "error") };
      }

      if (!client.isConfigured()) {
        return { redirectUrl: withQueryStatus(returnUrl, "error") };
      }

      try {
        const tokens = await client.exchangeCode(code);
        if (
          Array.isArray(tokens.grantedScopes) &&
          tokens.grantedScopes.length > 0 &&
          !tokens.grantedScopes.includes(CALENDAR_EVENTS_SCOPE)
        ) {
          await client.revokeToken(tokens.refreshToken || tokens.accessToken);
          return { redirectUrl: withQueryStatus(returnUrl, "missing_scope") };
        }

        const existing = await repository.findConnection(verified.credentialId);
        const refreshTokenEncrypted = tokens.refreshToken
          ? encryptSecret(tokens.refreshToken)
          : existing?.refreshTokenEncrypted;

        if (!refreshTokenEncrypted) {
          return { redirectUrl: withQueryStatus(returnUrl, "error") };
        }

        await repository.upsertConnection(verified.credentialId, {
          googleEmail: tokens.googleEmail ?? existing?.googleEmail ?? null,
          enabled: true,
          accessTokenEncrypted: encryptSecret(tokens.accessToken),
          refreshTokenEncrypted,
          tokenExpiresAt: tokens.expiresAt,
        });

        void syncUpcomingConfirmedSafely(verified.credentialId);
        return { redirectUrl: withQueryStatus(returnUrl, "connected") };
      } catch (err) {
        console.error("Falha ao concluir conexão com Google Agenda", err);
        return { redirectUrl: withQueryStatus(returnUrl, "error") };
      }
    },

    async setSyncEnabled(auth, enabled) {
      assertNonAdmin(auth);
      if (!client.isConfigured()) {
        throw AppError.serviceUnavailable(NOT_CONFIGURED_MESSAGE);
      }

      const existing = await repository.findConnection(auth.id);
      if (!existing) {
        throw AppError.notFound("Conta Google Agenda não conectada");
      }

      const updated = await repository.updateConnection(auth.id, { enabled });
      if (enabled) {
        void syncUpcomingConfirmedSafely(auth.id);
      }

      return {
        configured: true,
        connected: true,
        enabled: updated.enabled,
        googleEmail: updated.googleEmail ?? null,
      };
    },

    async disconnect(auth) {
      assertNonAdmin(auth);
      const existing = await repository.findConnection(auth.id);
      if (existing) {
        if (existing.refreshTokenEncrypted && client.isConfigured()) {
          try {
            const refreshToken = decryptSecret(existing.refreshTokenEncrypted);
            await client.revokeToken(refreshToken);
          } catch {
            // Ignore revoke failure during disconnect
          }
        }
        await repository.clearUpcomingEventIdsOfCredential(auth.id, new Date());
        await repository.deleteConnection(auth.id);
      }
    },

    syncAssignmentSafely,
    syncScheduleAssignmentSafely,
    syncUpcomingConfirmedSafely,
    removeAssignmentEventSafely,
    removeScheduleAssignmentEventSafely,
    removeScheduleEventsSafely,
    updateScheduleEventsSafely,
  };
}

export const googleCalendarService = createGoogleCalendarService();
