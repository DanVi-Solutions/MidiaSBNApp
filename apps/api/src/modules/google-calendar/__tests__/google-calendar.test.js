import { describe, expect, jest, test } from "@jest/globals";

process.env.NODE_ENV ??= "test";
process.env.DATABASE_URL ??= "postgresql://postgres:postgres@localhost:5432/midiasbn_test";
process.env.JWT_SECRET ??= "test-jwt-secret-with-more-than-32-characters";
process.env.CREDENTIAL_NUMBER_SECRET ??= "test-credential-secret-with-more-than-32-characters";
process.env.CORS_ORIGIN ??= "http://localhost:3000";

const { ROLES } = require("../../../shared/auth/roles.js");
const { createSchedulesService } = require("../../schedules/schedules.service.js");
const { createGoogleCalendarClient } = require("../google-calendar.client.js");
const { decryptSecret, encryptSecret, signOAuthState, verifyOAuthState } = require("../google-calendar.crypto.js");
const { createGoogleCalendarService } = require("../google-calendar.service.js");

const makeActor = (role, id, departmentIds = ["dept-1"]) => ({
  id,
  name: id,
  username: id,
  role,
  status: "ACTIVE",
  departmentIds,
});

function setupGoogleCalendarHarness({
  configured = true,
  initialConnections = {},
  initialAssignments = {},
  fetchResponses = {},
} = {}) {
  const connections = new Map(
    Object.entries(initialConnections).map(([credentialId, conn]) => [
      credentialId,
      { credentialId, calendarId: "primary", ...conn },
    ]),
  );
  const assignments = new Map(
    Object.entries(initialAssignments).map(([id, asg]) => [id, { id, ...asg }]),
  );

  const apiCalls = [];
  const config = {
    clientId: configured ? "google-client-id" : "",
    clientSecret: configured ? "google-client-secret" : "",
    redirectUri: configured ? "http://localhost:3333/google-calendar/callback" : "",
    durationMinutes: 120,
  };

  const fetchFn = jest.fn(async (url, init = {}) => {
    apiCalls.push({ url: String(url), method: init.method || "GET", body: init.body });

    if (String(url).startsWith("https://oauth2.googleapis.com/token")) {
      if (String(init.body || "").includes("grant_type=refresh_token")) {
        const custom = fetchResponses.refresh;
        if (custom) return custom;
        return new Response(
          JSON.stringify({ access_token: "fresh-access-token", expires_in: 3600 }),
          { status: 200, headers: { "Content-Type": "application/json" } },
        );
      }
      const custom = fetchResponses.exchange;
      if (custom) return custom;
      const idPayload = Buffer.from(JSON.stringify({ email: "user@gmail.com" })).toString("base64url");
      return new Response(
        JSON.stringify({
          access_token: "initial-access-token",
          refresh_token: "initial-refresh-token",
          expires_in: 3600,
          id_token: `hdr.${idPayload}.sig`,
        }),
        { status: 200, headers: { "Content-Type": "application/json" } },
      );
    }

    if (String(url).startsWith("https://oauth2.googleapis.com/revoke")) {
      return new Response(null, { status: 200 });
    }

    if (String(url).includes("/calendar/v3/calendars/") && init.method === "POST") {
      if (fetchResponses.createEvent) return fetchResponses.createEvent;
      return new Response(JSON.stringify({ id: `gcal-evt-${assignments.size + apiCalls.length}` }), {
        status: 200,
        headers: { "Content-Type": "application/json" },
      });
    }

    if (String(url).includes("/calendar/v3/calendars/") && init.method === "PATCH") {
      if (fetchResponses.updateEvent) return fetchResponses.updateEvent;
      return new Response(JSON.stringify({ id: "gcal-evt-updated" }), {
        status: 200,
        headers: { "Content-Type": "application/json" },
      });
    }

    if (String(url).includes("/calendar/v3/calendars/") && init.method === "DELETE") {
      return new Response(null, { status: 204 });
    }

    return new Response("Not Found", { status: 404 });
  });

  const repository = {
    findConnection: jest.fn(async (credentialId) => connections.get(credentialId) ?? null),
    upsertConnection: jest.fn(async (credentialId, data) => {
      const next = { id: `conn-${credentialId}`, credentialId, calendarId: "primary", ...data };
      connections.set(credentialId, next);
      return next;
    }),
    updateConnection: jest.fn(async (credentialId, data) => {
      const prev = connections.get(credentialId);
      const next = { ...prev, ...data };
      connections.set(credentialId, next);
      return next;
    }),
    deleteConnection: jest.fn(async (credentialId) => {
      connections.delete(credentialId);
    }),
    findAssignmentForSync: jest.fn(async (assignmentId) => assignments.get(assignmentId) ?? null),
    findAssignmentByScheduleAndCredential: jest.fn(async (scheduleId, credentialId) => {
      for (const asg of assignments.values()) {
        if (asg.schedule?.id === scheduleId && asg.credentialId === credentialId) return asg;
      }
      return null;
    }),
    findSyncedAssignmentsOfSchedule: jest.fn(async (scheduleId) =>
      [...assignments.values()].filter((asg) => asg.schedule?.id === scheduleId && asg.googleCalendarEventId),
    ),
    listUpcomingConfirmedUnsynced: jest.fn(async (credentialId, from) =>
      [...assignments.values()].filter(
        (asg) =>
          asg.credentialId === credentialId &&
          asg.confirmedAt &&
          asg.changeStatus !== "DECLINED" &&
          !asg.googleCalendarEventId &&
          asg.schedule?.published &&
          asg.schedule.scheduleAt >= from,
      ),
    ),
    setAssignmentEventId: jest.fn(async (assignmentId, googleCalendarEventId) => {
      const asg = assignments.get(assignmentId);
      if (asg) asg.googleCalendarEventId = googleCalendarEventId;
    }),
    clearUpcomingEventIdsOfCredential: jest.fn(async (credentialId, from) => {
      for (const asg of assignments.values()) {
        if (asg.credentialId === credentialId && asg.schedule?.scheduleAt >= from) {
          asg.googleCalendarEventId = null;
        }
      }
    }),
  };

  const client = createGoogleCalendarClient({ fetchFn, config });
  const service = createGoogleCalendarService({ repository, client });

  return { service, repository, connections, assignments, apiCalls };
}

describe("Google Calendar sync integration", () => {
  test("encrypts/decrypts secrets with AES-256-GCM and signs/verifies OAuth state JWTs", async () => {
    const encrypted = encryptSecret("my-secret-refresh-token");
    expect(encrypted.startsWith("v1:")).toBe(true);
    expect(encrypted).not.toContain("my-secret-refresh-token");
    expect(decryptSecret(encrypted)).toBe("my-secret-refresh-token");

    const state = await signOAuthState({
      credentialId: "vol-1",
      returnTo: "http://localhost:3000/profile",
    });
    const decoded = await verifyOAuthState(state);
    expect(decoded).toEqual({
      credentialId: "vol-1",
      returnTo: "http://localhost:3000/profile",
    });
  });

  test("handleCallback stores encrypted tokens, enables sync, redirects safely, and syncs existing confirmed schedules", async () => {
    const futureScheduleAt = new Date(Date.now() + 2 * 24 * 60 * 60 * 1000);
    const { service, connections, assignments } = setupGoogleCalendarHarness({
      initialAssignments: {
        "asg-confirmed": {
          credentialId: "vol-1",
          confirmedAt: new Date(),
          changeStatus: "NONE",
          googleCalendarEventId: null,
          schedule: {
            id: "sched-1",
            name: "Culto Domingo",
            description: "Chegar 30 min antes",
            scheduleAt: futureScheduleAt,
            published: true,
            department: { id: "dept-1", name: "Mídia" },
          },
        },
        "asg-unconfirmed": {
          credentialId: "vol-1",
          confirmedAt: null,
          changeStatus: "NONE",
          googleCalendarEventId: null,
          schedule: {
            id: "sched-2",
            name: "Ensaio",
            description: null,
            scheduleAt: futureScheduleAt,
            published: true,
            department: { id: "dept-1", name: "Mídia" },
          },
        },
      },
    });

    const state = await signOAuthState({
      credentialId: "vol-1",
      returnTo: "http://localhost:3000/profile",
    });
    const { redirectUrl } = await service.handleCallback({ code: "auth-code-123", state });
    await new Promise((resolve) => setImmediate(resolve));

    expect(redirectUrl).toBe("http://localhost:3000/profile?googleCalendar=connected");

    const savedConn = connections.get("vol-1");
    expect(savedConn).toBeDefined();
    expect(savedConn.enabled).toBe(true);
    expect(savedConn.googleEmail).toBe("user@gmail.com");
    expect(decryptSecret(savedConn.refreshTokenEncrypted)).toBe("initial-refresh-token");

    // Upcoming confirmed assignment got synced; unconfirmed did not
    expect(assignments.get("asg-confirmed").googleCalendarEventId).toMatch(/^gcal-evt-/);
    expect(assignments.get("asg-unconfirmed").googleCalendarEventId).toBeNull();
  });

  test("handleCallback rejects tokens missing calendar.events scope without saving connection", async () => {
    const { service, connections, apiCalls } = setupGoogleCalendarHarness({
      fetchResponses: {
        exchange: new Response(
          JSON.stringify({
            access_token: "partial-access-token",
            refresh_token: "partial-refresh-token",
            expires_in: 3600,
            scope: "openid email",
          }),
          { status: 200, headers: { "Content-Type": "application/json" } },
        ),
      },
    });

    const state = await signOAuthState({
      credentialId: "vol-1",
      returnTo: "http://localhost:3000/profile",
    });
    const { redirectUrl } = await service.handleCallback({ code: "auth-code-partial", state });

    expect(redirectUrl).toBe("http://localhost:3000/profile?googleCalendar=missing_scope");
    expect(connections.has("vol-1")).toBe(false);
    expect(apiCalls.some((c) => c.url.includes("oauth2.googleapis.com/revoke"))).toBe(true);
  });

  test("syncAssignmentSafely honors enabled toggle, refreshes expired tokens, and pauses on invalid_grant", async () => {
    const futureScheduleAt = new Date(Date.now() + 3 * 24 * 60 * 60 * 1000);
    const baseAssignment = {
      credentialId: "vol-1",
      confirmedAt: new Date(),
      changeStatus: "NONE",
      googleCalendarEventId: null,
      schedule: {
        id: "sched-1",
        name: "Culto Noite",
        description: null,
        scheduleAt: futureScheduleAt,
        published: true,
        department: { id: "dept-1", name: "Áudio" },
      },
    };

    // 1. Disabled toggle skips Google API calls
    const disabledHarness = setupGoogleCalendarHarness({
      initialConnections: {
        "vol-1": {
          enabled: false,
          accessTokenEncrypted: encryptSecret("valid-token"),
          refreshTokenEncrypted: encryptSecret("refresh-token"),
          tokenExpiresAt: new Date(Date.now() + 3600 * 1000),
        },
      },
      initialAssignments: { "asg-1": { ...baseAssignment } },
    });
    await disabledHarness.service.syncAssignmentSafely("asg-1");
    expect(disabledHarness.apiCalls).toHaveLength(0);
    expect(disabledHarness.assignments.get("asg-1").googleCalendarEventId).toBeNull();

    // 2. Expired access token refreshes automatically then creates event
    const refreshHarness = setupGoogleCalendarHarness({
      initialConnections: {
        "vol-1": {
          enabled: true,
          accessTokenEncrypted: encryptSecret("expired-token"),
          refreshTokenEncrypted: encryptSecret("refresh-token"),
          tokenExpiresAt: new Date(Date.now() - 10 * 1000),
        },
      },
      initialAssignments: { "asg-1": { ...baseAssignment } },
    });
    await refreshHarness.service.syncAssignmentSafely("asg-1");
    expect(refreshHarness.apiCalls.some((c) => c.url.includes("oauth2.googleapis.com/token"))).toBe(true);
    expect(refreshHarness.assignments.get("asg-1").googleCalendarEventId).toMatch(/^gcal-evt-/);
    expect(decryptSecret(refreshHarness.connections.get("vol-1").accessTokenEncrypted)).toBe("fresh-access-token");

    // 3. Revoked refresh token (invalid_grant) pauses sync gracefully without throwing
    const revokedHarness = setupGoogleCalendarHarness({
      initialConnections: {
        "vol-1": {
          enabled: true,
          accessTokenEncrypted: encryptSecret("expired-token"),
          refreshTokenEncrypted: encryptSecret("revoked-refresh-token"),
          tokenExpiresAt: new Date(Date.now() - 10 * 1000),
        },
      },
      initialAssignments: { "asg-1": { ...baseAssignment } },
      fetchResponses: {
        refresh: new Response(JSON.stringify({ error: "invalid_grant" }), {
          status: 400,
          headers: { "Content-Type": "application/json" },
        }),
      },
    });
    await expect(revokedHarness.service.syncAssignmentSafely("asg-1")).resolves.toBeUndefined();
    expect(revokedHarness.connections.get("vol-1").enabled).toBe(false);
  });

  test("removeAssignmentEventSafely and updateScheduleEventsSafely delete/update calendar events", async () => {
    const futureScheduleAt = new Date(Date.now() + 2 * 24 * 60 * 60 * 1000);
    const { service, assignments, apiCalls } = setupGoogleCalendarHarness({
      initialConnections: {
        "vol-1": {
          enabled: true,
          accessTokenEncrypted: encryptSecret("valid-token"),
          refreshTokenEncrypted: encryptSecret("refresh-token"),
          tokenExpiresAt: new Date(Date.now() + 3600 * 1000),
        },
      },
      initialAssignments: {
        "asg-1": {
          credentialId: "vol-1",
          confirmedAt: new Date(),
          changeStatus: "NONE",
          googleCalendarEventId: "gcal-existing-1",
          schedule: {
            id: "sched-1",
            name: "Culto Atualizado",
            description: "Nova observação",
            scheduleAt: futureScheduleAt,
            published: true,
            department: { id: "dept-1", name: "Mídia" },
          },
        },
      },
    });

    await service.updateScheduleEventsSafely("sched-1");
    expect(apiCalls.some((c) => c.method === "PATCH" && c.url.includes("gcal-existing-1"))).toBe(true);

    await service.removeAssignmentEventSafely("asg-1");
    expect(apiCalls.some((c) => c.method === "DELETE" && c.url.includes("gcal-existing-1"))).toBe(true);
    expect(assignments.get("asg-1").googleCalendarEventId).toBeNull();
  });

  test("schedulesService.confirmPresence and decline trigger Google Calendar sync hooks", async () => {
    const vol = makeActor(ROLES.VOLUNTEER, "vol-1", ["dept-1"]);
    const futureScheduleAt = new Date(Date.now() + 2 * 24 * 60 * 60 * 1000);
    const state = {
      id: "asg-1",
      changeStatus: "NONE",
      confirmedAt: null,
      checkedInAt: null,
      credential: { id: vol.id, name: vol.name },
      credentialChange: null,
      schedule: {
        id: "sched-1",
        name: "Culto",
        description: null,
        scheduleAt: futureScheduleAt,
        department: { id: "dept-1", name: "Mídia", hasSongs: false },
      },
    };

    const googleCalendar = {
      syncAssignmentSafely: jest.fn(async () => {}),
      syncScheduleAssignmentSafely: jest.fn(async () => {}),
      removeAssignmentEventSafely: jest.fn(async () => {}),
      removeScheduleAssignmentEventSafely: jest.fn(async () => {}),
      removeScheduleEventsSafely: jest.fn(async () => {}),
      updateScheduleEventsSafely: jest.fn(async () => {}),
    };

    const schedulesSvc = createSchedulesService({
      repository: {
        findOwnAssignment: async () => state,
        confirmPresence: async () => {
          state.confirmedAt = new Date();
          return true;
        },
        markDeclined: async () => {
          state.changeStatus = "DECLINED";
          state.confirmedAt = null;
          return true;
        },
        countDeclined: async () => 0,
      },
      departments: { findById: async () => null },
      notifier: {
        safely: async (fn) => fn(),
        to: jest.fn(async () => {}),
        discardAboutSchedule: jest.fn(async () => {}),
        discardForEveryone: jest.fn(async () => {}),
      },
      recipients: { departmentLeadersOf: async () => [] },
      googleCalendar,
    });

    await schedulesSvc.confirmPresence(vol, "asg-1");
    expect(googleCalendar.syncAssignmentSafely).toHaveBeenCalledWith("asg-1");

    await schedulesSvc.decline(vol, "asg-1");
    expect(googleCalendar.removeAssignmentEventSafely).toHaveBeenCalledWith("asg-1");
  });
});
