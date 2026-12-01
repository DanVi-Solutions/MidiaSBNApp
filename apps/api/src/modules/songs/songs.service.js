import { env } from "../../config/env.js";
import { participatesIn } from "../../shared/auth/departmentAccess.js";
import { ROLES, isAdmin, isAtLeast } from "../../shared/auth/roles.js";
import { AppError } from "../../shared/errors/AppError.js";
import { musicCatalogClient } from "./songs.external.js";
import { songsRepository } from "./songs.repository.js";

const cleanOptionalText = (value) => {
  if (value === undefined) return undefined;
  if (value === null) return null;
  const trimmed = String(value).trim();
  return trimmed ? trimmed : null;
};

function startOfTodayInAppZone(now = new Date()) {
  if (typeof globalThis.Temporal !== "undefined") {
    return new Date(
      globalThis.Temporal.Instant.fromEpochMilliseconds(now.getTime())
        .toZonedDateTimeISO(env.APP_TIME_ZONE)
        .startOfDay().epochMilliseconds,
    );
  }

  const readParts = (date) =>
    new Intl.DateTimeFormat("en-CA", {
      timeZone: env.APP_TIME_ZONE,
      year: "numeric",
      month: "2-digit",
      day: "2-digit",
      hour: "2-digit",
      minute: "2-digit",
      second: "2-digit",
      hour12: false,
    })
      .formatToParts(date)
      .reduce((acc, part) => {
        if (part.type !== "literal") acc[part.type] = Number(part.value);
        return acc;
      }, {});

  const nowParts = readParts(now);
  const utcMidnight = Date.UTC(nowParts.year, nowParts.month - 1, nowParts.day, 0, 0, 0);
  const zonedAtUtcMidnight = readParts(new Date(utcMidnight));
  const asUtc = Date.UTC(
    zonedAtUtcMidnight.year,
    zonedAtUtcMidnight.month - 1,
    zonedAtUtcMidnight.day,
    zonedAtUtcMidnight.hour % 24,
    zonedAtUtcMidnight.minute,
    zonedAtUtcMidnight.second,
  );
  return new Date(utcMidnight - (asUtc - utcMidnight));
}

function isConfirmedAssignment(entry, actorId) {
  return (
    entry.credentialId === actorId &&
    entry.changeStatus !== "DECLINED" &&
    entry.changeStatus !== "REQUESTED" &&
    Boolean(entry.confirmedAt)
  );
}

export function canActorManageScheduleSongs(auth, schedule) {
  if (!auth || !schedule?.department?.hasSongs) return false;
  if (isAdmin(auth)) return true;
  if (!participatesIn(auth, schedule.departmentId)) return false;
  if (isAtLeast(auth.role, ROLES.DEPARTMENT_MANAGER)) return true;
  return (schedule.credentials || []).some((entry) => isConfirmedAssignment(entry, auth.id));
}

export function createSongsService({
  repository = songsRepository,
  catalog = musicCatalogClient,
  now = () => new Date(),
} = {}) {
  async function findAuthorizedScheduleOrThrow(auth, scheduleId) {
    const schedule = await repository.findScheduleForSongAccess(scheduleId);
    if (!schedule) {
      throw AppError.notFound("Escala não encontrada");
    }

    if (!schedule.department?.hasSongs) {
      throw AppError.forbidden(
        "Apenas escalas de ministérios com gerenciamento de músicas habilitado podem receber repertório",
      );
    }

    if (isAdmin(auth)) {
      return schedule;
    }

    if (!participatesIn(auth, schedule.departmentId)) {
      throw AppError.forbidden("Você não participa do ministério desta escala");
    }

    if (isAtLeast(auth.role, ROLES.DEPARTMENT_MANAGER)) {
      return schedule;
    }

    if (!schedule.published && auth.role === ROLES.VOLUNTEER) {
      throw AppError.notFound("Escala não encontrada");
    }

    const myEntry = (schedule.credentials || []).find((entry) => entry.credentialId === auth.id);

    if (!myEntry || myEntry.changeStatus === "DECLINED" || myEntry.changeStatus === "REQUESTED") {
      throw AppError.forbidden(
        "Somente membros escalados e confirmados neste dia e horário ou líderes a partir de Gerente do Ministério podem gerenciar as músicas deste culto",
      );
    }

    if (!myEntry.confirmedAt) {
      throw AppError.forbidden(
        "Confirme sua presença nesta escala antes de gerenciar as músicas deste culto",
      );
    }

    return schedule;
  }

  async function findSongOrThrow(scheduleId, songId) {
    const song = await repository.findSongById(songId);
    if (!song || song.scheduleId !== scheduleId) {
      throw AppError.notFound("Música não encontrada nesta escala");
    }
    return song;
  }

  return {
    async listUpcoming() {
      const [musicDepartment, schedules] = await Promise.all([
        repository.findSongsDepartment(),
        repository.listUpcomingWorshipSchedules({
          from: startOfTodayInAppZone(now()),
        }),
      ]);
      return {
        musicDepartment: musicDepartment ?? null,
        schedules,
      };
    },

    async searchCatalog(auth, { scheduleId, q }) {
      await findAuthorizedScheduleOrThrow(auth, scheduleId);
      return catalog.searchTracks(q);
    },

    async lookupLyrics(auth, { scheduleId, title, artist, album, duration }) {
      await findAuthorizedScheduleOrThrow(auth, scheduleId);
      return catalog.fetchLyrics({ title, artist, album, duration });
    },

    async getTrackPreview(auth, deezerTrackId) {
      return catalog.getTrackPreview(deezerTrackId);
    },

    async getTrackDetails(auth, { scheduleId, deezerTrackId }) {
      await findAuthorizedScheduleOrThrow(auth, scheduleId);
      return catalog.fetchTrackDetails(deezerTrackId);
    },

    async addSong(auth, scheduleId, payload) {
      await findAuthorizedScheduleOrThrow(auth, scheduleId);
      return repository.addSong(scheduleId, {
        title: payload.title.trim(),
        artist: payload.artist.trim(),
        album: cleanOptionalText(payload.album) ?? null,
        coverUrl: cleanOptionalText(payload.coverUrl) ?? null,
        deezerTrackId: cleanOptionalText(payload.deezerTrackId) ?? null,
        deezerLink: cleanOptionalText(payload.deezerLink) ?? null,
        durationSeconds: payload.durationSeconds ?? null,
        musicalKey: cleanOptionalText(payload.musicalKey) ?? null,
        bpm: payload.bpm ?? null,
        notes: cleanOptionalText(payload.notes) ?? null,
        lyrics: cleanOptionalText(payload.lyrics) ?? null,
        lyricsSource: cleanOptionalText(payload.lyricsSource) ?? null,
        addedById: auth.id,
      });
    },

    async updateSong(auth, scheduleId, songId, payload) {
      await findAuthorizedScheduleOrThrow(auth, scheduleId);
      await findSongOrThrow(scheduleId, songId);
      return repository.updateSong(songId, {
        ...(payload.title !== undefined && { title: payload.title.trim() }),
        ...(payload.artist !== undefined && { artist: payload.artist.trim() }),
        ...(payload.album !== undefined && { album: cleanOptionalText(payload.album) }),
        ...(payload.coverUrl !== undefined && { coverUrl: cleanOptionalText(payload.coverUrl) }),
        ...(payload.deezerTrackId !== undefined && { deezerTrackId: cleanOptionalText(payload.deezerTrackId) }),
        ...(payload.deezerLink !== undefined && { deezerLink: cleanOptionalText(payload.deezerLink) }),
        ...(payload.durationSeconds !== undefined && { durationSeconds: payload.durationSeconds }),
        ...(payload.musicalKey !== undefined && { musicalKey: cleanOptionalText(payload.musicalKey) }),
        ...(payload.bpm !== undefined && { bpm: payload.bpm }),
        ...(payload.notes !== undefined && { notes: cleanOptionalText(payload.notes) }),
        ...(payload.lyrics !== undefined && { lyrics: cleanOptionalText(payload.lyrics) }),
        ...(payload.lyricsSource !== undefined && { lyricsSource: cleanOptionalText(payload.lyricsSource) }),
      });
    },

    async reorderSongs(auth, scheduleId, { songIds }) {
      await findAuthorizedScheduleOrThrow(auth, scheduleId);
      const currentSongs = await repository.listSongsByScheduleId(scheduleId);
      const currentIds = currentSongs.map((song) => song.id);
      const currentSet = new Set(currentIds);
      const allMatch = songIds.length === currentIds.length && songIds.every((id) => currentSet.has(id));
      if (!allMatch) {
        throw AppError.unprocessable("A lista enviada não corresponde às músicas atuais desta escala");
      }
      return repository.reorderSongs(scheduleId, songIds);
    },

    async removeSong(auth, scheduleId, songId) {
      await findAuthorizedScheduleOrThrow(auth, scheduleId);
      await findSongOrThrow(scheduleId, songId);
      await repository.removeSong(scheduleId, songId);
    },

    async copySet(auth, targetScheduleId, { sourceScheduleId, mode = "replace" }) {
      await findAuthorizedScheduleOrThrow(auth, targetScheduleId);

      if (sourceScheduleId === targetScheduleId) {
        throw AppError.unprocessable("Escolha uma escala de destino diferente da origem");
      }

      const source = await repository.findScheduleForSongAccess(sourceScheduleId);
      if (!source || !source.department?.hasSongs) {
        throw AppError.notFound("Escala de origem não encontrada");
      }
      if (!source.published && !isAdmin(auth) && !isAtLeast(auth.role, ROLES.SCHEDULER_MANAGER)) {
        throw AppError.notFound("Escala de origem não encontrada");
      }

      const sourceSongs = await repository.listSongsByScheduleId(sourceScheduleId);
      if (sourceSongs.length === 0) {
        throw AppError.unprocessable("A escala de origem não possui músicas para copiar");
      }

      return repository.copySongsToSchedule({
        sourceScheduleId,
        targetScheduleId,
        mode,
        addedById: auth.id,
      });
    },
  };
}

export const songsService = createSongsService();
