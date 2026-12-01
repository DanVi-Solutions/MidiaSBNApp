import { z } from "zod";
import { uuidParam } from "../../shared/http/schemas.js";

const songTitle = z
  .string()
  .trim()
  .min(1, "Informe o título da música")
  .max(160, "Título da música muito longo");

const songArtist = z
  .string()
  .trim()
  .min(1, "Informe o artista ou ministério da música")
  .max(160, "Nome do artista muito longo");

const optionalShortText = (max) => z.string().trim().max(max).nullable().optional();

function isValidHttpsUrl(value, allowedHosts = null) {
  if (!value) return true;
  let parsed;
  try {
    parsed = new URL(value);
  } catch {
    return false;
  }
  if (parsed.protocol !== "https:") return false;
  if (parsed.username || parsed.password) return false;
  if (allowedHosts) {
    const host = parsed.hostname.toLowerCase();
    return allowedHosts.some((allowed) => host === allowed || host.endsWith(`.${allowed}`));
  }
  return true;
}

const optionalHttpsUrl = (message, allowedHosts = null) =>
  z
    .string()
    .trim()
    .max(500)
    .refine((value) => isValidHttpsUrl(value, allowedHosts), message)
    .nullable()
    .optional();

const coverUrlField = optionalHttpsUrl("URL da capa deve usar protocolo https://");
const deezerLinkField = optionalHttpsUrl("Link do Deezer deve ser uma URL https:// válida do Deezer", [
  "deezer.com",
  "deezer.page.link",
]);

const lyricsText = z.string().max(30000, "Letra muito longa").nullable().optional();

const bpmField = z
  .number()
  .int("BPM deve ser um número inteiro")
  .min(20, "BPM deve estar entre 20 e 300")
  .max(300, "BPM deve estar entre 20 e 300")
  .nullable()
  .optional();

export const scheduleIdParams = z.object({
  scheduleId: uuidParam("ID da escala"),
});

export const scheduleSongParams = z.object({
  scheduleId: uuidParam("ID da escala"),
  songId: uuidParam("ID da música na escala"),
});

export const deezerTrackParams = z.object({
  deezerTrackId: z
    .string()
    .trim()
    .regex(/^\d{1,30}$/, "ID de faixa inválido"),
});

export const catalogSearchQuery = z.object({
  scheduleId: uuidParam("ID da escala"),
  q: z.string().trim().min(2, "Digite pelo menos 2 caracteres para buscar").max(120),
});

export const lyricsLookupQuery = z.object({
  scheduleId: uuidParam("ID da escala"),
  title: z.string().trim().min(1, "Informe o título da música").max(160),
  artist: z.string().trim().min(1, "Informe o artista").max(160),
  album: z.string().trim().max(160).optional(),
  duration: z.coerce.number().int().positive().max(36000).optional(),
});

export const trackDetailsQuery = z.object({
  scheduleId: uuidParam("ID da escala"),
  deezerTrackId: z
    .string()
    .trim()
    .regex(/^\d{1,30}$/, "ID de faixa inválido"),
});

export const createSongItemBody = z.object({
  title: songTitle,
  artist: songArtist,
  album: optionalShortText(160),
  coverUrl: coverUrlField,
  deezerTrackId: optionalShortText(40),
  deezerLink: deezerLinkField,
  durationSeconds: z.number().int().positive().max(36000).nullable().optional(),
  musicalKey: optionalShortText(20),
  bpm: bpmField,
  notes: optionalShortText(255),
  lyrics: lyricsText,
  lyricsSource: optionalShortText(30),
});

export const updateSongItemBody = z
  .object({
    title: songTitle.optional(),
    artist: songArtist.optional(),
    album: optionalShortText(160),
    coverUrl: coverUrlField,
    deezerTrackId: optionalShortText(40),
    deezerLink: deezerLinkField,
    durationSeconds: z.number().int().positive().max(36000).nullable().optional(),
    musicalKey: optionalShortText(20),
    bpm: bpmField,
    notes: optionalShortText(255),
    lyrics: lyricsText,
    lyricsSource: optionalShortText(30),
  })
  .refine((data) => Object.values(data).some((v) => v !== undefined), "Informe ao menos um campo para atualizar");

export const reorderSongsBody = z.object({
  songIds: z
    .array(uuidParam("ID da música"))
    .min(1, "Informe as músicas para reordenar")
    .max(50)
    .transform((ids) => [...new Set(ids)]),
});

export const copySetBody = z.object({
  sourceScheduleId: uuidParam("ID da escala de origem"),
  mode: z.enum(["replace", "append"]).default("replace"),
});
