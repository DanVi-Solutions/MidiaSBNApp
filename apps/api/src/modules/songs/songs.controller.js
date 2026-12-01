import { songsService } from "./songs.service.js";

export function createSongsController(service = songsService) {
  return {
    async listUpcoming(req, res) {
      res.json(await service.listUpcoming(req.auth));
    },

    async searchCatalog(req, res) {
      res.json(await service.searchCatalog(req.auth, req.validated.query));
    },

    async lookupLyrics(req, res) {
      res.json(await service.lookupLyrics(req.auth, req.validated.query));
    },

    async getTrackPreview(req, res) {
      res.json(await service.getTrackPreview(req.auth, req.validated.params.deezerTrackId));
    },

    async getTrackDetails(req, res) {
      res.json(await service.getTrackDetails(req.auth, req.validated.query));
    },

    async addSong(req, res) {
      res.status(201).json(await service.addSong(req.auth, req.validated.params.scheduleId, req.validated.body));
    },

    async updateSong(req, res) {
      res.json(
        await service.updateSong(
          req.auth,
          req.validated.params.scheduleId,
          req.validated.params.songId,
          req.validated.body,
        ),
      );
    },

    async reorderSongs(req, res) {
      res.json(await service.reorderSongs(req.auth, req.validated.params.scheduleId, req.validated.body));
    },

    async removeSong(req, res) {
      await service.removeSong(req.auth, req.validated.params.scheduleId, req.validated.params.songId);
      res.status(204).end();
    },

    async copySet(req, res) {
      res.json(await service.copySet(req.auth, req.validated.params.scheduleId, req.validated.body));
    },
  };
}
