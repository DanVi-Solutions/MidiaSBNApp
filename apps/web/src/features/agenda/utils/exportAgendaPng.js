import {
  lastDayOfMonthIso,
  monthLabelOf,
} from "@/features/agenda/utils/agendaDates";
import { PILL, exportBrandedPng } from "@/features/exports/brandedDocument";
import { formatExportPeriod } from "@/features/schedules/utils/exportSchedulePng";
import {
  WEEKDAY_FULL_PT,
  compareScheduleEvents,
  getWeekdayIndex,
  parseIsoDateParts,
} from "@/features/schedules/utils/scheduleDates";
import { SITE_URL } from "@/lib/siteUrl";

const PUBLIC_AGENDA_URL = `${SITE_URL}agenda-anual`;

export const EXPORT_MODE = Object.freeze({ MONTH: "month", WEEK: "week" });

export function buildAgendaExportPayload({
  events,
  mode,
  monthKey,
  weekStart,
  weekEnd,
  includeMinistries = true,
}) {
  const from = mode === EXPORT_MODE.WEEK ? weekStart : `${monthKey}-01`;
  const until =
    mode === EXPORT_MODE.WEEK ? weekEnd : lastDayOfMonthIso(monthKey);
  const inRange = events
    .filter(
      (event) =>
        event.published && event.dateIso >= from && event.dateIso <= until,
    )
    .sort(compareScheduleEvents);

  const slots = inRange
    .flatMap((event) => event.times.map((time) => ({ ...event, time })))
    .sort(compareScheduleEvents);

  const days = new Map();
  for (const event of slots) {
    if (!days.has(event.dateIso)) {
      days.set(event.dateIso, {
        dateIso: event.dateIso,
        weekdayLabel: WEEKDAY_FULL_PT[getWeekdayIndex(event.dateIso)] || "",
        items: [],
      });
    }
    days.get(event.dateIso).items.push({
      id: `${event.id}-${event.time}`,
      time: event.time,
      name: event.name,
      location: event.location,
      ministries: includeMinistries
        ? event.departments.map((department) => department.name)
        : [],
    });
  }

  return {
    mode,
    from,
    until,
    periodLabel:
      mode === EXPORT_MODE.WEEK
        ? `Semana de ${formatExportPeriod(parseIsoDateParts(weekStart), parseIsoDateParts(weekEnd))}`
        : monthLabelOf(monthKey),
    days: [...days.values()],
    total: inRange.length,
    includeMinistries,
  };
}

function toDocument(payload) {
  return {
    header: {
      eyebrow: "EVENTOS DA IGREJA",
      title: "Agenda Anual",
      period: payload.periodLabel,
      note: "",
      chips: [
        {
          text: payload.total === 1 ? "1 evento" : `${payload.total} eventos`,
        },
      ],
    },
    legend: [],
    days: payload.days.map((day) => ({
      dateIso: day.dateIso,
      weekdayLabel: day.weekdayLabel,
      items: day.items.map((item) => ({
        lead: { value: item.time },
        title: item.name,
        subtitle: item.location,
        isOpen: false,
        pills: item.ministries.map((text) => ({ text, tone: PILL.SOLID })),
      })),
    })),
    footer: {
      url: PUBLIC_AGENDA_URL,
      eyebrow: "AGENDA ANUAL",
      heading: "Acompanhe a agenda da igreja",
      description:
        "Escaneie o QR Code ao lado ou acesse o link abaixo para ver todos os eventos do ano.",
    },
  };
}

export function exportAgendaPng(payload) {
  const fileName = `agenda-anual-${payload.from}-a-${payload.until}.png`;
  return exportBrandedPng(toDocument(payload), fileName);
}
