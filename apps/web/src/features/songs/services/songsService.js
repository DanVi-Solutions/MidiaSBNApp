import { apiRequest } from "@/lib/apiClient";

export function listUpcomingWorshipSongs() {
  return apiRequest("/songs/upcoming");
}

export function searchDeezerCatalog({ scheduleId, query }) {
  const params = new URLSearchParams({
    scheduleId: String(scheduleId ?? ""),
    q: String(query ?? "").trim(),
  });
  return apiRequest(`/songs/catalog/search?${params.toString()}`);
}

export function lookupSongLyrics({ scheduleId, title, artist, album, duration }) {
  const params = new URLSearchParams({
    scheduleId: String(scheduleId ?? ""),
    title: String(title ?? "").trim(),
    artist: String(artist ?? "").trim(),
  });
  if (album) params.set("album", String(album).trim());
  if (Number.isFinite(Number(duration)) && Number(duration) > 0) {
    params.set("duration", String(Math.round(Number(duration))));
  }
  return apiRequest(`/songs/catalog/lyrics?${params.toString()}`);
}

export function addSongToSchedule(scheduleId, payload) {
  return apiRequest(`/songs/schedules/${encodeURIComponent(scheduleId)}/items`, {
    method: "POST",
    body: payload,
  });
}

export function updateSongInSchedule(scheduleId, songId, payload) {
  return apiRequest(
    `/songs/schedules/${encodeURIComponent(scheduleId)}/items/${encodeURIComponent(songId)}`,
    {
      method: "PATCH",
      body: payload,
    }
  );
}

export function reorderSongsInSchedule(scheduleId, songIds) {
  return apiRequest(
    `/songs/schedules/${encodeURIComponent(scheduleId)}/items/reorder`,
    {
      method: "PUT",
      body: { songIds },
    }
  );
}

export function removeSongFromSchedule(scheduleId, songId) {
  return apiRequest(
    `/songs/schedules/${encodeURIComponent(scheduleId)}/items/${encodeURIComponent(songId)}`,
    {
      method: "DELETE",
    }
  );
}

export function copySongSetToSchedule(
  targetScheduleId,
  { sourceScheduleId, mode = "replace" }
) {
  return apiRequest(
    `/songs/schedules/${encodeURIComponent(targetScheduleId)}/copy-set`,
    {
      method: "POST",
      body: { sourceScheduleId, mode },
    }
  );
}

export function getSongPreviewUrl(deezerTrackId) {
  return apiRequest(
    `/songs/catalog/preview/${encodeURIComponent(deezerTrackId)}`
  );
}

export function lookupTrackDetails({ scheduleId, deezerTrackId }) {
  const params = new URLSearchParams({
    scheduleId: String(scheduleId ?? ""),
    deezerTrackId: String(deezerTrackId ?? "").trim(),
  });
  return apiRequest(`/songs/catalog/track-details?${params.toString()}`);
}

export function formatSingleSongForCopy(song) {
  if (!song?.lyrics?.trim()) return "";
  return `${song.title} — ${song.artist}\n\n${song.lyrics.trim()}`;
}
