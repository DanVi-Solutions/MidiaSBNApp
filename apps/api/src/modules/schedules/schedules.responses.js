import { z } from "zod";
import { ROLE_LIST } from "../../shared/auth/roles.js";

const department = z.object({ id: z.uuid(), name: z.string(), hasSongs: z.boolean().optional() });
const person = z.object({
  id: z.uuid(),
  name: z.string(),
  username: z.string().nullable(),
  role: z.enum(ROLE_LIST).optional(),
});
const scheduleSong = z.object({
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
  addedBy: z.object({ id: z.uuid(), name: z.string() }).nullable(),
});
const changeStatus = z.enum(["NONE", "REQUESTED", "REJECTED", "DECLINED"]).meta({
  description:
    "Situação da participação: NONE (normal), REQUESTED (substituto indicado, aguardando resposta), REJECTED " +
    "(substituto recusou), DECLINED (avisou que não vai, sem substituto: aguardando os líderes substituírem).",
});

const attendance = {
  confirmedAt: z.iso.datetime().nullable().meta({
    description: "Quando a pessoa confirmou presença. `null` = ainda não confirmou. O check-in só libera depois disso.",
  }),
  checkedInAt: z.iso.datetime().nullable().meta({ description: "Quando a pessoa fez o check-in. `null` = ainda não fez." }),
};

const scheduleBase = z.object({
  id: z.uuid(),
  name: z.string(),
  description: z.string().nullable(),
  scheduleAt: z.iso.datetime(),
  published: z.boolean().meta({ description: "`false` = rascunho, visível só para quem gerencia as escalas." }),
  selfSignup: z.boolean().meta({ description: "`true` = os próprios membros do ministério se inscrevem." }),
  volunteersNeeded: z.number().int().nullable().meta({ description: "Quantidade de pessoas que a escala precisa." }),
  recurringEventId: z.uuid().nullable().meta({ description: "Evento recorrente que gerou a escala, se houver." }),
  agendaEventId: z.uuid().nullable().meta({
    description:
      "Evento da Agenda Anual que gerou a escala, se houver. Só o líder geral ou acima pode apagá-la, e a data não pode ser alterada na aba de escalas.",
  }),
  agendaSlot: z.string().nullable().meta({
    description:
      "Horário do evento na agenda que gerou a escala (a escala nasce no mesmo horário ou 1 hora antes, conforme configuração do evento na agenda). Mudar o horário da escala não altera o evento.",
    example: "20:00",
  }),
  department,
  assignedCount: z.number().int().meta({ description: "Quantidade de pessoas escaladas." }),
  songsCount: z.number().int().optional().meta({ description: "Quantidade de músicas vinculadas à escala." }),
});

export const scheduleList = z.array(scheduleBase);

export const window = z.object({
  cycleMonth: z.string().meta({ description: "Mês em que o ciclo atual começou.", example: "2026-11" }),
  editableFrom: z.iso.datetime().meta({ description: "Agora: escalas anteriores não podem ser alteradas." }),
  editableUntil: z.iso.datetime().meta({
    description: "Limite exclusivo: escalas a partir deste instante ainda estão travadas.",
  }),
  lastEditableDay: z.string().meta({
    description: "Último dia liberado (o 1º domingo do mês +2 do ciclo).",
    example: "2027-01-03",
  }),
  nextReleaseOn: z.string().meta({
    description: "Dia em que o próximo ciclo começa e mais um mês é liberado.",
    example: "2026-12-18",
  }),
  purgeBefore: z.iso.datetime().meta({
    description: "Escalas anteriores a este instante (meses antes do ciclo atual) são apagadas automaticamente.",
  }),
});

export const schedule = scheduleBase.extend({
  assignments: z.array(
    z.object({
      id: z.uuid().meta({ description: "ID da participação (usado nos pedidos de troca)." }),
      changeStatus,
      ...attendance,
      credential: person,
      credentialChange: z.object({ id: z.uuid(), name: z.string() }).nullable().meta({
        description: "Substituto indicado no pedido de troca, se houver.",
      }),
    }),
  ),
  songs: z.array(scheduleSong).optional(),
});

export const assigned = z.object({
  schedule,
  warnings: z.array(z.enum(["NO_WEEKLY_AVAILABILITY", "UNAVAILABLE", "WORSHIP_SERVICE", "OVER_CAPACITY"])).meta({
    description:
      "Avisos sobre a pessoa escalada: NO_WEEKLY_AVAILABILITY (não marcou disponibilidade neste dia e período), " +
      "UNAVAILABLE (registrou uma ausência neste horário), WORSHIP_SERVICE (a escala coincide com o culto dela), " +
      "OVER_CAPACITY (a escala passou de `volunteersNeeded`). " +
      "A escalação é feita mesmo assim.",
  }),
});

export const myAssignment = z.object({
  id: z.uuid().meta({
    description: "ID da participação. Use para confirmar presença, fazer check-in e pedir troca (`POST /change-requests`).",
  }),
  changeStatus,
  ...attendance,
  credentialChange: z.object({ id: z.uuid(), name: z.string() }).nullable(),
  schedule: z.object({
    id: z.uuid(),
    name: z.string(),
    description: z.string().nullable(),
    scheduleAt: z.iso.datetime(),
    department,
  }),
  checkIn: z.object({
    opensAt: z.iso.datetime().meta({ description: "A partir de quando o check-in é aceito (10 minutos antes do início)." }),
    closesAt: z.iso.datetime().meta({ description: "Até quando o check-in é aceito: o fim do dia da escala (23:59:59)." }),
  }),
});

export const myAssignments = z.array(myAssignment);

export const candidates = z.array(
  z.object({
    credential: person,
    hasWeeklyAvailability: z.boolean().meta({ description: "Marcou disponibilidade neste dia da semana e período." }),
    isUnavailable: z.boolean().meta({ description: "Registrou uma ausência que cobre o horário da escala." }),
    available: z.boolean().meta({ description: "Resumo: disponível e sem ausência registrada." }),
    worshipService: z.enum(["SUNDAY_0815", "SUNDAY_1030", "SUNDAY_1800"]).nullable().meta({
      description: "Culto de domingo que a pessoa frequenta, se informou.",
    }),
    worshipConflict: z.boolean().meta({
      description: "`true` se a escala coincide com o culto da pessoa (ela deixaria de ir ao culto dela).",
    }),
  }),
);

export const openSchedules = z.array(
  scheduleBase.extend({
    freeSlots: z.number().int().meta({ description: "Vagas restantes." }),
    signedUp: z.boolean().meta({ description: "`true` se a pessoa logada já está inscrita." }),
  }),
);

export const distribution = z.object({
  dryRun: z.boolean(),
  seed: z.number().int().meta({
    description: "Semente usada nos sorteios. Reenvie com `dryRun: false` para salvar a mesma proposta da prévia.",
  }),
  assignedTotal: z.number().int().meta({ description: "Total de pessoas escaladas (ou que seriam, em `dryRun`)." }),
  missingTotal: z.number().int().meta({ description: "Total de vagas que não puderam ser preenchidas." }),
  schedules: z.array(
    z.object({
      schedule: z.object({
        id: z.uuid(),
        name: z.string(),
        scheduleAt: z.iso.datetime(),
        day: z.string().meta({ description: "Data local da escala.", example: "2026-12-06" }),
        department,
      }),
      requested: z.number().int().meta({ description: "Quantidade total desejada." }),
      alreadyAssigned: z.number().int().meta({ description: "Pessoas que já estavam na escala antes da distribuição." }),
      assigned: z.array(
        z.object({
          credential: person,
          sameDayConflict: z.boolean().meta({
            description: "`true` se a pessoa ficou com mais de uma escala no mesmo dia (evitado ao máximo).",
          }),
          worshipConflict: z.boolean().meta({
            description: "`true` se a escala coincide com o culto da pessoa (evitado antes de qualquer outro critério).",
          }),
        }),
      ),
      missing: z.number().int().meta({
        description: "Vagas não preenchidas por falta de pessoas disponíveis no ministério.",
      }),
    }),
  ),
});
