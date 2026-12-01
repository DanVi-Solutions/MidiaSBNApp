import { AppError } from "../../shared/errors/AppError.js";

const DEEZER_SEARCH_URL = "https://api.deezer.com/search/track";
const DEEZER_TRACK_URL = "https://api.deezer.com/track";
const RECCOBEATS_AUDIO_FEATURES_URL = "https://api.reccobeats.com/v1/audio-features";
const LRCLIB_GET_URL = "https://lrclib.net/api/get";
const LRCLIB_SEARCH_URL = "https://lrclib.net/api/search";
const LRCLIB_USER_AGENT = "ServusApp/1.0 (https://servus.app)";

const PITCH_CLASSES = ["C", "C#", "D", "Eb", "E", "F", "F#", "G", "Ab", "A", "Bb", "B"];

function normalizeBpm(value) {
  const num = Number(value);
  if (!Number.isFinite(num)) return null;
  const rounded = Math.round(num);
  return rounded >= 20 && rounded <= 300 ? rounded : null;
}

function formatPitchClassKey(key, mode) {
  if (!Number.isInteger(key) || key < 0 || key >= PITCH_CLASSES.length) {
    return null;
  }
  const note = PITCH_CLASSES[key];
  return mode === 0 ? `${note}m` : note;
}

export function cleanTrackTitle(rawTitle) {
  return String(rawTitle ?? "")
    .replace(/\s*\((?:ao vivo|live|feat\.?|ft\.?|part\.?|acústico|acoustic|deluxe|remaster(?:ed)?|versão[^)]*|version[^)]*)[^)]*\)/gi, "")
    .replace(/\s*\[(?:ao vivo|live|feat\.?|ft\.?|part\.?|acústico|acoustic)[^\]]*\]/gi, "")
    .replace(/\s*[-–—]\s*(?:ao vivo|live|acústico|acoustic).*$/i, "")
    .replace(/\s+/g, " ")
    .trim();
}

export function cleanArtistName(rawArtist) {
  return String(rawArtist ?? "")
    .split(/\s*(?:,|&|feat\.?|ft\.?|part\.?|\bx\b)\s*/i)[0]
    .trim();
}

export function stripLrcTimestamps(syncedLyrics) {
  if (!syncedLyrics) return "";
  return String(syncedLyrics)
    .split(/\r?\n/)
    .map((line) => line.replace(/^\s*(?:\[\d{1,3}:\d{2}(?:[.:]\d{1,3})?\]\s*)+/, "").trimEnd())
    .join("\n")
    .replace(/\n{3,}/g, "\n\n")
    .trim();
}

function extractLrclibText(record) {
  if (!record || record.instrumental) return "";
  const plain = typeof record.plainLyrics === "string" ? record.plainLyrics.trim() : "";
  if (plain) return plain;
  const synced = typeof record.syncedLyrics === "string" ? stripLrcTimestamps(record.syncedLyrics) : "";
  return synced;
}

async function fetchJsonSafe(fetchImpl, url, { headers, timeoutMs }) {
  try {
    const response = await fetchImpl(url, {
      headers,
      signal: typeof AbortSignal?.timeout === "function" ? AbortSignal.timeout(timeoutMs) : undefined,
    });
    if (!response.ok) return null;
    return await response.json();
  } catch {
    return null;
  }
}

export function createMusicCatalogClient({ fetchImpl = globalThis.fetch } = {}) {
  async function tryLrclib({ title, artist, album, duration }) {
    const headers = { "User-Agent": LRCLIB_USER_AGENT };

    if (title && artist) {
      const exactParams = new URLSearchParams({
        track_name: title,
        artist_name: artist,
        ...(album ? { album_name: album } : {}),
        ...(Number.isFinite(Number(duration)) && Number(duration) > 0 ? { duration: String(Math.round(Number(duration))) } : {}),
      });
      const exactRecord = await fetchJsonSafe(fetchImpl, `${LRCLIB_GET_URL}?${exactParams.toString()}`, {
        headers,
        timeoutMs: 6000,
      });
      const exactText = extractLrclibText(exactRecord);
      if (exactText) {
        return { lyrics: exactText, source: "LRCLIB", sourceUrl: null };
      }
    }

    const cleanedTitle = cleanTrackTitle(title) || title;
    const cleanedArtist = cleanArtistName(artist) || artist;

    if (cleanedTitle && cleanedArtist) {
      const searchParams = new URLSearchParams({
        track_name: cleanedTitle,
        artist_name: cleanedArtist,
      });
      const records = await fetchJsonSafe(fetchImpl, `${LRCLIB_SEARCH_URL}?${searchParams.toString()}`, {
        headers,
        timeoutMs: 6000,
      });
      if (Array.isArray(records)) {
        for (const record of records) {
          const text = extractLrclibText(record);
          if (text) {
            return { lyrics: text, source: "LRCLIB", sourceUrl: null };
          }
        }
      }
    }

    const queryText = [cleanedTitle, cleanedArtist].filter(Boolean).join(" ").trim();
    if (queryText) {
      const freeParams = new URLSearchParams({ q: queryText });
      const records = await fetchJsonSafe(fetchImpl, `${LRCLIB_SEARCH_URL}?${freeParams.toString()}`, {
        headers,
        timeoutMs: 6000,
      });
      if (Array.isArray(records)) {
        for (const record of records) {
          const text = extractLrclibText(record);
          if (text) {
            return { lyrics: text, source: "LRCLIB", sourceUrl: null };
          }
        }
      }
    }

    return null;
  }

  return {
    async searchTracks(query) {
      const cleanQuery = String(query ?? "").trim();
      if (!cleanQuery) return [];

      const params = new URLSearchParams({ q: cleanQuery, limit: "15" });
      let payload;
      try {
        const response = await fetchImpl(`${DEEZER_SEARCH_URL}?${params.toString()}`, {
          signal: typeof AbortSignal?.timeout === "function" ? AbortSignal.timeout(8000) : undefined,
        });
        if (!response.ok) {
          throw new AppError("Não foi possível consultar o catálogo do Deezer no momento. Tente novamente.", 502);
        }
        payload = await response.json();
      } catch (error) {
        if (error instanceof AppError) throw error;
        throw new AppError("Não foi possível consultar o catálogo do Deezer no momento. Tente novamente.", 502);
      }

      if (payload?.error) {
        throw new AppError("Não foi possível consultar o catálogo do Deezer no momento. Tente novamente.", 502);
      }

      const items = Array.isArray(payload?.data) ? payload.data : [];
      return items
        .filter((track) => track?.id && track?.title && track?.artist?.name)
        .map((track) => ({
          deezerTrackId: String(track.id),
          title: String(track.title).slice(0, 160),
          titleShort: String(track.title_short || track.title).slice(0, 160),
          artist: String(track.artist.name).slice(0, 160),
          album: track.album?.title ? String(track.album.title).slice(0, 160) : null,
          coverUrl: track.album?.cover_medium || track.album?.cover_small || track.album?.cover || null,
          deezerLink: track.link ? String(track.link).slice(0, 500) : null,
          durationSeconds: Number.isFinite(Number(track.duration)) ? Math.round(Number(track.duration)) : null,
          previewUrl: track.preview ? String(track.preview) : null,
        }));
    },

    async fetchLyrics({ title, artist, album = null, duration = null }) {
      const lrclibResult = await tryLrclib({ title, artist, album, duration });
      if (lrclibResult) return lrclibResult;

      return { lyrics: null, source: null, sourceUrl: null };
    },

    async getTrackPreview(deezerTrackId) {
      const cleanId = String(deezerTrackId ?? "").trim();
      if (!/^\d{1,30}$/.test(cleanId)) {
        return { previewUrl: null };
      }

      const payload = await fetchJsonSafe(
        fetchImpl,
        `${DEEZER_TRACK_URL}/${encodeURIComponent(cleanId)}`,
        { timeoutMs: 6000 },
      );

      const previewUrl =
        typeof payload?.preview === "string" && payload.preview.trim()
          ? payload.preview.trim()
          : null;

      return { previewUrl };
    },

    async fetchTrackDetails(deezerTrackId) {
      const cleanId = String(deezerTrackId ?? "").trim();
      if (!/^\d{1,30}$/.test(cleanId)) {
        return { bpm: null, musicalKey: null };
      }

      const payload = await fetchJsonSafe(
        fetchImpl,
        `${DEEZER_TRACK_URL}/${encodeURIComponent(cleanId)}`,
        { timeoutMs: 6000 },
      );

      const deezerBpm = normalizeBpm(payload?.bpm);
      const isrc = typeof payload?.isrc === "string" ? payload.isrc.trim() : "";

      let reccobeatsBpm = null;
      let musicalKey = null;

      if (isrc) {
        const rb = await fetchJsonSafe(
          fetchImpl,
          `${RECCOBEATS_AUDIO_FEATURES_URL}?ids=${encodeURIComponent(isrc)}`,
          {
            headers: { Accept: "application/json" },
            timeoutMs: 5000,
          },
        );
        const feature = Array.isArray(rb)
          ? rb[0]
          : Array.isArray(rb?.content)
            ? rb.content[0]
            : null;
        if (feature) {
          reccobeatsBpm = normalizeBpm(feature.tempo);
          musicalKey = formatPitchClassKey(feature.key, feature.mode);
        }
      }

      return {
        bpm: reccobeatsBpm ?? deezerBpm ?? null,
        musicalKey: musicalKey ?? null,
      };
    },
  };
}

export const musicCatalogClient = createMusicCatalogClient();
