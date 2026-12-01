import { z } from "zod";

const personRef = z.object({
  id: z.uuid(),
  name: z.string(),
});

const departmentRef = z.object({
  id: z.uuid(),
  name: z.string(),
});

export const catalogTrack = z.object({
  deezerTrackId: z.string(),
  title: z.string(),
  titleShort: z.string(),
  artist: z.string(),
  album: z.string().nullable(),
  coverUrl: z.string().nullable(),
  deezerLink: z.string().nullable(),
  durationSeconds: z.number().int().nullable(),
  previewUrl: z.string().nullable(),
});

export const catalogTrackList = z.array(catalogTrack);

export const lyricsLookupResult = z.object({
  lyrics: z.string().nullable(),
  source: z.string().nullable(),
  sourceUrl: z.string().nullable(),
});

export const trackPreviewResult = z.object({
  previewUrl: z.string().nullable(),
});

export const trackDetailsResult = z.object({
  bpm: z.number().int().nullable(),
  musicalKey: z.string().nullable(),
});

export const scheduleSong = z.object({
  id: z.uuid(),
  scheduleId: z.uuid(),
  position: z.number().int(),
  title: z.string(),
  artist: z.string(),
  album: z.string().nullable(),
  coverUrl: z.string().nullable(),
  deezerTrackId: z.string().nullable(),
  deezerLink: z.string().nullable(),
  durationSeconds: z.number().int().nullable(),
  musicalKey: z.string().nullable(),
  bpm: z.number().int().nullable(),
  notes: z.string().nullable(),
  lyrics: z.string().nullable(),
  lyricsSource: z.string().nullable(),
  createdAt: z.iso.datetime(),
  updatedAt: z.iso.datetime(),
  addedBy: personRef.nullable(),
});

export const scheduleSongList = z.array(scheduleSong);

export const upcomingWorshipSchedule = z.object({
  id: z.uuid(),
  name: z.string(),
  description: z.string().nullable(),
  scheduleAt: z.iso.datetime(),
  department: departmentRef.nullable(),
  songs: z.array(scheduleSong),
});

export const upcomingWorshipScheduleList = z.array(upcomingWorshipSchedule);

export const upcomingWorshipResponse = z.object({
  musicDepartment: departmentRef.nullable(),
  schedules: upcomingWorshipScheduleList,
});
