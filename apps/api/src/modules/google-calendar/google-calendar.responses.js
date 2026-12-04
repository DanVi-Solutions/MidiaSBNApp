import { z } from "zod";

export const status = z.object({
  configured: z.boolean().meta({
    description: "`true` se o servidor está configurado para se conectar ao Google Agenda.",
  }),
  connected: z.boolean().meta({
    description: "`true` se a pessoa logada vinculou uma conta Google.",
  }),
  enabled: z.boolean().meta({
    description: "`true` se a sincronização automática de escalas confirmadas está ativa.",
  }),
  googleEmail: z.string().nullable().meta({
    description: "E-mail da conta Google vinculada, quando disponível.",
  }),
});

export const authUrl = z.object({
  url: z.string().url().meta({
    description: "URL de autorização OAuth2 do Google para redirecionar o navegador.",
  }),
});
