import { prisma } from "../../config/database.js";

const personSelect = { select: { id: true, name: true, role: true } };

const scheduleSongSelect = {
  id: true,
  scheduleId: true,
  position: true,
  title: true,
  artist: true,
  album: true,
  coverUrl: true,
  deezerTrackId: true,
  deezerLink: true,
  durationSeconds: true,
  musicalKey: true,
  bpm: true,
  notes: true,
  lyrics: true,
  lyricsSource: true,
  createdAt: true,
  updatedAt: true,
  addedBy: personSelect,
};

const stripDeveloper = (person) =>
  person && person.role !== "DEVELOPER" ? { id: person.id, name: person.name } : null;

export function toScheduleSong(row) {
  if (!row) return null;
  return {
    ...row,
    addedBy: stripDeveloper(row.addedBy),
  };
}

export function toUpcomingWorshipSchedule(row) {
  if (!row) return null;
  return {
    id: row.id,
    name: row.name,
    description: row.description ?? null,
    scheduleAt: row.scheduleAt,
    department: row.department ? { id: row.department.id, name: row.department.name } : null,
    songs: Array.isArray(row.songs) ? row.songs.map(toScheduleSong) : [],
  };
}

export const songsRepository = {
  async findSongsDepartment() {
    return prisma.department.findFirst({
      where: { hasSongs: true },
      select: { id: true, name: true },
    });
  },

  async findScheduleForSongAccess(scheduleId) {
    return prisma.schedule.findUnique({
      where: { id: scheduleId },
      select: {
        id: true,
        name: true,
        description: true,
        scheduleAt: true,
        published: true,
        departmentId: true,
        department: { select: { id: true, name: true, hasSongs: true } },
        credentials: { select: { credentialId: true, changeStatus: true, confirmedAt: true } },
      },
    });
  },

  async listUpcomingWorshipSchedules({ from, limit = 30 }) {
    const rows = await prisma.schedule.findMany({
      where: {
        published: true,
        scheduleAt: { gte: from },
        department: { hasSongs: true },
      },
      select: {
        id: true,
        name: true,
        description: true,
        scheduleAt: true,
        department: { select: { id: true, name: true } },
        songs: {
          select: scheduleSongSelect,
          orderBy: [{ position: "asc" }, { createdAt: "asc" }],
        },
      },
      orderBy: [{ scheduleAt: "asc" }, { department: { name: "asc" } }],
      take: limit,
    });
    return rows.map(toUpcomingWorshipSchedule);
  },

  async listSongsByScheduleId(scheduleId) {
    const rows = await prisma.scheduleSong.findMany({
      where: { scheduleId },
      select: scheduleSongSelect,
      orderBy: [{ position: "asc" }, { createdAt: "asc" }],
    });
    return rows.map(toScheduleSong);
  },

  async findSongById(songId) {
    return toScheduleSong(
      await prisma.scheduleSong.findUnique({
        where: { id: songId },
        select: scheduleSongSelect,
      }),
    );
  },

  async addSong(scheduleId, data) {
    return toScheduleSong(
      await prisma.$transaction(async (tx) => {
        const last = await tx.scheduleSong.findFirst({
          where: { scheduleId },
          select: { position: true },
          orderBy: { position: "desc" },
        });
        const nextPosition = last ? last.position + 1 : 0;

        return tx.scheduleSong.create({
          data: {
            ...data,
            scheduleId,
            position: nextPosition,
          },
          select: scheduleSongSelect,
        });
      }),
    );
  },

  async updateSong(songId, data) {
    return toScheduleSong(
      await prisma.scheduleSong.update({
        where: { id: songId },
        data,
        select: scheduleSongSelect,
      }),
    );
  },

  async reorderSongs(scheduleId, orderedSongIds) {
    await prisma.$transaction(
      orderedSongIds.map((id, position) =>
        prisma.scheduleSong.update({
          where: { id },
          data: { position },
        }),
      ),
    );
    return this.listSongsByScheduleId(scheduleId);
  },

  async copySongsToSchedule({ sourceScheduleId, targetScheduleId, mode = "replace", addedById }) {
    await prisma.$transaction(async (tx) => {
      const sourceSongs = await tx.scheduleSong.findMany({
        where: { scheduleId: sourceScheduleId },
        orderBy: [{ position: "asc" }, { createdAt: "asc" }],
      });

      let basePosition = 0;
      if (mode === "replace") {
        await tx.scheduleSong.deleteMany({ where: { scheduleId: targetScheduleId } });
      } else {
        const last = await tx.scheduleSong.findFirst({
          where: { scheduleId: targetScheduleId },
          select: { position: true },
          orderBy: { position: "desc" },
        });
        basePosition = last ? last.position + 1 : 0;
      }

      for (let i = 0; i < sourceSongs.length; i++) {
        const song = sourceSongs[i];
        await tx.scheduleSong.create({
          data: {
            scheduleId: targetScheduleId,
            position: basePosition + i,
            title: song.title,
            artist: song.artist,
            album: song.album,
            coverUrl: song.coverUrl,
            deezerTrackId: song.deezerTrackId,
            deezerLink: song.deezerLink,
            durationSeconds: song.durationSeconds,
            musicalKey: song.musicalKey,
            bpm: song.bpm,
            notes: song.notes,
            lyrics: song.lyrics,
            lyricsSource: song.lyricsSource,
            addedById: addedById ?? null,
          },
        });
      }
    });

    return this.listSongsByScheduleId(targetScheduleId);
  },

  async removeSong(scheduleId, songId) {
    await prisma.$transaction(async (tx) => {
      await tx.scheduleSong.delete({ where: { id: songId } });
      const remaining = await tx.scheduleSong.findMany({
        where: { scheduleId },
        select: { id: true },
        orderBy: [{ position: "asc" }, { createdAt: "asc" }],
      });
      await Promise.all(
        remaining.map((item, position) =>
          tx.scheduleSong.update({
            where: { id: item.id },
            data: { position },
          }),
        ),
      );
    });
  },
};
