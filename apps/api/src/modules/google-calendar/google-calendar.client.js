import { env } from "../../config/env.js";

const GOOGLE_AUTH_URL = "https://accounts.google.com/o/oauth2/v2/auth";
const GOOGLE_TOKEN_URL = "https://oauth2.googleapis.com/token";
const GOOGLE_REVOKE_URL = "https://oauth2.googleapis.com/revoke";
const GOOGLE_USERINFO_URL = "https://oauth2.googleapis.com/v2/userinfo";
const GOOGLE_CALENDAR_API_BASE = "https://www.googleapis.com/calendar/v3";
export const CALENDAR_EVENTS_SCOPE = "https://www.googleapis.com/auth/calendar.events";
const SCOPES = `${CALENDAR_EVENTS_SCOPE} openid email`;

export const defaultGoogleCalendarConfig = {
  get clientId() {
    return env.GOOGLE_CLIENT_ID || "";
  },
  get clientSecret() {
    return env.GOOGLE_CLIENT_SECRET || "";
  },
  get redirectUri() {
    return env.GOOGLE_CALENDAR_REDIRECT_URI || "";
  },
  get durationMinutes() {
    return env.GOOGLE_CALENDAR_EVENT_DURATION_MINUTES ?? 120;
  },
};

function decodeEmailFromIdToken(idToken) {
  if (!idToken || typeof idToken !== "string") return null;
  const parts = idToken.split(".");
  if (parts.length < 2) return null;
  try {
    const payload = JSON.parse(Buffer.from(parts[1], "base64url").toString("utf8"));
    return typeof payload?.email === "string" ? payload.email : null;
  } catch {
    return null;
  }
}

async function parseJsonSafe(response) {
  try {
    return await response.json();
  } catch {
    return null;
  }
}

export function buildCalendarEvent(
  schedule,
  { timeZone = env.APP_TIME_ZONE, durationMinutes = env.GOOGLE_CALENDAR_EVENT_DURATION_MINUTES ?? 120 } = {},
) {
  const startAt = schedule.scheduleAt instanceof Date ? schedule.scheduleAt : new Date(schedule.scheduleAt);
  const endAt = new Date(startAt.getTime() + durationMinutes * 60_000);
  const departmentName = schedule.department?.name || "Ministério";
  const details = [
    `Ministério: ${departmentName}`,
    ...(schedule.description ? [schedule.description] : []),
    "Sincronizado automaticamente pelo Servus.",
  ].join("\n\n");

  return {
    summary: `${schedule.name} — ${departmentName}`,
    description: details,
    start: { dateTime: startAt.toISOString(), timeZone },
    end: { dateTime: endAt.toISOString(), timeZone },
    extendedProperties: {
      private: {
        servusScheduleId: String(schedule.id),
      },
    },
  };
}

export function createGoogleCalendarClient({
  fetchFn = fetch,
  config = defaultGoogleCalendarConfig,
} = {}) {
  const isConfigured = () => Boolean(config.clientId && config.clientSecret && config.redirectUri);

  function buildAuthUrl({ state }) {
    const params = new URLSearchParams({
      client_id: config.clientId,
      redirect_uri: config.redirectUri,
      response_type: "code",
      scope: SCOPES,
      access_type: "offline",
      prompt: "consent",
      include_granted_scopes: "true",
      state,
    });
    return `${GOOGLE_AUTH_URL}?${params.toString()}`;
  }

  async function exchangeCode(code) {
    const body = new URLSearchParams({
      code: String(code),
      client_id: config.clientId,
      client_secret: config.clientSecret,
      redirect_uri: config.redirectUri,
      grant_type: "authorization_code",
    });

    const response = await fetchFn(GOOGLE_TOKEN_URL, {
      method: "POST",
      headers: { "Content-Type": "application/x-www-form-urlencoded" },
      body: body.toString(),
    });
    const data = await parseJsonSafe(response);
    if (!response.ok || !data?.access_token) {
      const error = new Error(data?.error_description || data?.error || "Falha ao autenticar com o Google");
      error.status = response.status;
      throw error;
    }

    let googleEmail = decodeEmailFromIdToken(data.id_token);
    if (!googleEmail) {
      const profileRes = await fetchFn(GOOGLE_USERINFO_URL, {
        headers: { Authorization: `Bearer ${data.access_token}` },
      }).catch(() => null);
      if (profileRes?.ok) {
        const profile = await parseJsonSafe(profileRes);
        if (typeof profile?.email === "string") {
          googleEmail = profile.email;
        }
      }
    }

    const expiresInSeconds = Number(data.expires_in) || 3600;
    const grantedScopes = typeof data.scope === "string" ? data.scope.split(/\s+/).filter(Boolean) : [];
    return {
      accessToken: data.access_token,
      refreshToken: typeof data.refresh_token === "string" ? data.refresh_token : null,
      expiresAt: new Date(Date.now() + expiresInSeconds * 1000),
      googleEmail,
      grantedScopes,
    };
  }

  async function refreshAccessToken(refreshToken) {
    const body = new URLSearchParams({
      refresh_token: String(refreshToken),
      client_id: config.clientId,
      client_secret: config.clientSecret,
      grant_type: "refresh_token",
    });

    const response = await fetchFn(GOOGLE_TOKEN_URL, {
      method: "POST",
      headers: { "Content-Type": "application/x-www-form-urlencoded" },
      body: body.toString(),
    });
    const data = await parseJsonSafe(response);
    if (!response.ok || !data?.access_token) {
      const error = new Error(data?.error_description || data?.error || "Falha ao renovar acesso ao Google Agenda");
      error.status = response.status;
      if (data?.error === "invalid_grant" || response.status === 400 || response.status === 401) {
        error.revoked = true;
      }
      throw error;
    }

    const expiresInSeconds = Number(data.expires_in) || 3600;
    return {
      accessToken: data.access_token,
      expiresAt: new Date(Date.now() + expiresInSeconds * 1000),
    };
  }

  async function revokeToken(token) {
    if (!token) return;
    const body = new URLSearchParams({ token: String(token) });
    await fetchFn(GOOGLE_REVOKE_URL, {
      method: "POST",
      headers: { "Content-Type": "application/x-www-form-urlencoded" },
      body: body.toString(),
    }).catch(() => null);
  }

  async function createEvent({ accessToken, calendarId = "primary", event }) {
    const response = await fetchFn(
      `${GOOGLE_CALENDAR_API_BASE}/calendars/${encodeURIComponent(calendarId)}/events`,
      {
        method: "POST",
        headers: {
          Authorization: `Bearer ${accessToken}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify(event),
      },
    );
    const data = await parseJsonSafe(response);
    if (!response.ok || !data?.id) {
      const error = new Error(data?.error?.message || "Falha ao criar evento no Google Agenda");
      error.status = response.status;
      throw error;
    }
    return { id: data.id };
  }

  async function updateEvent({ accessToken, calendarId = "primary", eventId, event }) {
    const response = await fetchFn(
      `${GOOGLE_CALENDAR_API_BASE}/calendars/${encodeURIComponent(calendarId)}/events/${encodeURIComponent(eventId)}`,
      {
        method: "PATCH",
        headers: {
          Authorization: `Bearer ${accessToken}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify(event),
      },
    );
    if (response.status === 404 || response.status === 410) {
      return { notFound: true };
    }
    const data = await parseJsonSafe(response);
    if (!response.ok || !data?.id) {
      const error = new Error(data?.error?.message || "Falha ao atualizar evento no Google Agenda");
      error.status = response.status;
      throw error;
    }
    return { id: data.id };
  }

  async function deleteEvent({ accessToken, calendarId = "primary", eventId }) {
    const response = await fetchFn(
      `${GOOGLE_CALENDAR_API_BASE}/calendars/${encodeURIComponent(calendarId)}/events/${encodeURIComponent(eventId)}`,
      {
        method: "DELETE",
        headers: { Authorization: `Bearer ${accessToken}` },
      },
    );
    if (response.ok || response.status === 404 || response.status === 410) {
      return;
    }
    const data = await parseJsonSafe(response);
    const error = new Error(data?.error?.message || "Falha ao remover evento no Google Agenda");
    error.status = response.status;
    throw error;
  }

  return {
    isConfigured,
    buildAuthUrl,
    exchangeCode,
    refreshAccessToken,
    revokeToken,
    createEvent,
    updateEvent,
    deleteEvent,
  };
}

export const googleCalendarClient = createGoogleCalendarClient();
