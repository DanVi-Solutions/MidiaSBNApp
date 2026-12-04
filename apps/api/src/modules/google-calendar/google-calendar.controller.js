import { googleCalendarService } from "./google-calendar.service.js";

export function createGoogleCalendarController(service = googleCalendarService) {
  return {
    async status(req, res) {
      res.json(await service.getStatus(req.auth));
    },

    async authUrl(req, res) {
      res.json(await service.createAuthUrl(req.auth, req.validated.body));
    },

    async callback(req, res) {
      const { redirectUrl } = await service.handleCallback(req.validated.query);
      res.redirect(302, redirectUrl);
    },

    async updateSync(req, res) {
      res.json(await service.setSyncEnabled(req.auth, req.validated.body.enabled));
    },

    async disconnect(req, res) {
      await service.disconnect(req.auth);
      res.status(204).end();
    },
  };
}
