import { createDocumentedRouter } from "../../shared/docs/documentedRouter.js";
import { markdown } from "../../shared/docs/markdown.js";
import { createGoogleCalendarController } from "./google-calendar.controller.js";
import * as res from "./google-calendar.responses.js";
import { authUrlBody, callbackQuery, syncBody } from "./google-calendar.validation.js";

const controller = createGoogleCalendarController();

export const googleCalendarRouter = createDocumentedRouter({
  prefix: "/google-calendar",
  tag: "GoogleCalendar",
  tagDescription: markdown(
    "Sincronização automática de escalas confirmadas com o **Google Agenda** do usuário logado.",
  ),
});
const r = googleCalendarRouter;

r.get(
  "/status",
  {
    summary: "Consultar status da integração com Google Agenda",
    description: markdown("Informa se a conta está vinculada e se a sincronização automática está ativa."),
    responses: { 200: res.status },
  },
  controller.status,
);

r.post(
  "/auth-url",
  {
    summary: "Gerar URL de autorização do Google Agenda",
    description: markdown("Retorna a URL OAuth2 do Google para conectar a agenda da pessoa logada."),
    body: authUrlBody,
    responses: {
      200: res.authUrl,
      503: { description: "Integração com Google Agenda não configurada no servidor" },
    },
  },
  controller.authUrl,
);

r.get(
  "/callback",
  {
    auth: false,
    summary: "Callback OAuth2 do Google Agenda",
    description: markdown("Recebe o código de autorização do Google, salva os tokens e redireciona para o app."),
    query: callbackQuery,
    responses: { 302: { description: "Redireciona para a página de perfil do frontend" } },
  },
  controller.callback,
);

r.patch(
  "/sync",
  {
    summary: "Ativar ou desativar sincronização automática",
    description: markdown(
      "Quando ativada, todas as escalas futuras já confirmadas (e as próximas confirmações) passam a ser " +
        "adicionadas ao Google Agenda.",
    ),
    body: syncBody,
    responses: {
      200: res.status,
      404: { description: "Conta Google Agenda não conectada" },
    },
  },
  controller.updateSync,
);

r.delete(
  "/connection",
  {
    summary: "Desconectar Google Agenda",
    description: markdown("Revoga o acesso e remove os tokens salvos do Google Agenda."),
    responses: { 204: null },
  },
  controller.disconnect,
);
