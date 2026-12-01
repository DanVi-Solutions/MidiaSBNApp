import { createDocumentedRouter } from "../../shared/docs/documentedRouter.js";
import { markdown } from "../../shared/docs/markdown.js";
import { musicCatalogRateLimit, tooManyAttemptsResponse } from "../../shared/middlewares/rateLimit.js";
import { createSongsController } from "./songs.controller.js";
import * as res from "./songs.responses.js";
import {
  catalogSearchQuery,
  copySetBody,
  createSongItemBody,
  deezerTrackParams,
  lyricsLookupQuery,
  reorderSongsBody,
  scheduleIdParams,
  scheduleSongParams,
  trackDetailsQuery,
  updateSongItemBody,
} from "./songs.validation.js";

const controller = createSongsController();

export const songsRouter = createDocumentedRouter({
  prefix: "/songs",
  tag: "Songs",
  tagDescription: markdown(
    "**Músicas dos Cultos**: repertório e letras selecionadas diretamente nas escalas.",
    "",
    "- Qualquer membro ativo de qualquer ministério pode visualizar `GET /songs/upcoming` (cultos próximos) e copiar letras.",
    "- Somente escalas do ministério definido com `hasSongs: true` permitem adicionar músicas.",
    "- Nessas escalas, podem gerenciar músicas (e consultar Deezer/LRCLIB): membros escalados com presença confirmada naquele dia e horário, Gerente do Ministério ou Líder Geral do ministério, e Administradores.",
    "- Um Responsável das Escalas que NÃO esteja escalado naquele culto específico não pode adicionar ou editar músicas nele.",
  ),
});
const r = songsRouter;

r.get(
  "/upcoming",
  {
    summary: "Listar próximos cultos do ministério responsável pelas músicas",
    responses: { 200: res.upcomingWorshipResponse },
  },
  controller.listUpcoming,
);

r.get(
  "/catalog/search",
  {
    summary: "Buscar músicas no catálogo Deezer para uma escala",
    before: [musicCatalogRateLimit],
    query: catalogSearchQuery,
    responses: { 200: res.catalogTrackList, 429: tooManyAttemptsResponse },
  },
  controller.searchCatalog,
);

r.get(
  "/catalog/lyrics",
  {
    summary: "Buscar letra da música (LRCLIB) para uma escala",
    before: [musicCatalogRateLimit],
    query: lyricsLookupQuery,
    responses: { 200: res.lyricsLookupResult, 429: tooManyAttemptsResponse },
  },
  controller.lookupLyrics,
);

r.get(
  "/catalog/preview/:deezerTrackId",
  {
    summary: "Obter prévia de áudio de 30s da música no Deezer",
    before: [musicCatalogRateLimit],
    params: deezerTrackParams,
    responses: { 200: res.trackPreviewResult, 429: tooManyAttemptsResponse },
  },
  controller.getTrackPreview,
);

r.get(
  "/catalog/track-details",
  {
    summary: "Obter BPM e tom sugeridos da música no Deezer/ReccoBeats",
    before: [musicCatalogRateLimit],
    query: trackDetailsQuery,
    responses: { 200: res.trackDetailsResult, 429: tooManyAttemptsResponse },
  },
  controller.getTrackDetails,
);

r.post(
  "/schedules/:scheduleId/items",
  {
    summary: "Adicionar música a uma escala de culto",
    params: scheduleIdParams,
    body: createSongItemBody,
    responses: { 201: res.scheduleSong },
  },
  controller.addSong,
);

r.put(
  "/schedules/:scheduleId/items/reorder",
  {
    summary: "Reordenar músicas de uma escala de culto",
    params: scheduleIdParams,
    body: reorderSongsBody,
    responses: { 200: res.scheduleSongList },
  },
  controller.reorderSongs,
);

r.patch(
  "/schedules/:scheduleId/items/:songId",
  {
    summary: "Editar música de uma escala de culto",
    params: scheduleSongParams,
    body: updateSongItemBody,
    responses: { 200: res.scheduleSong },
  },
  controller.updateSong,
);

r.delete(
  "/schedules/:scheduleId/items/:songId",
  {
    summary: "Remover música de uma escala de culto",
    params: scheduleSongParams,
    responses: { 204: null },
  },
  controller.removeSong,
);

r.post(
  "/schedules/:scheduleId/copy-set",
  {
    summary: "Copiar set completo de músicas de outra escala para esta escala",
    params: scheduleIdParams,
    body: copySetBody,
    responses: { 200: res.scheduleSongList },
  },
  controller.copySet,
);
