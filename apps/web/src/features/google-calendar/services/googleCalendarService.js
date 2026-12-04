import { apiRequest } from "@/lib/apiClient";

export function getGoogleCalendarStatus() {
  return apiRequest("/google-calendar/status");
}

export function requestGoogleCalendarAuthUrl(returnTo) {
  return apiRequest("/google-calendar/auth-url", {
    method: "POST",
    body: returnTo ? { returnTo } : {},
  });
}

export function setGoogleCalendarSyncEnabled(enabled) {
  return apiRequest("/google-calendar/sync", {
    method: "PATCH",
    body: { enabled: Boolean(enabled) },
  });
}

export function disconnectGoogleCalendar() {
  return apiRequest("/google-calendar/connection", {
    method: "DELETE",
  });
}
