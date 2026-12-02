import {
  DAY_TONE,
  PILL,
  exportBrandedPng,
} from "@/features/exports/brandedDocument";
import {
  APP_TIME_ZONE,
  MONTH_FULL_PT,
  WEEKDAY_FULL_PT,
  compareScheduleEvents,
  getTodayIsoInZone,
  getWeekdayIndex,
  parseIsoDateParts,
} from "@/features/schedules/utils/scheduleDates";
import { SITE_URL } from "@/lib/siteUrl";

function slugifyFilePart(value) {
  return (
    String(value ?? "escala")
      .normalize("NFD")
      .replace(/[\u0300-\u036f]/g, "")
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, "-")
      .replace(/^-+|-+$/g, "") || "escala"
  );
}

function formatDayAndMonth(parts) {
  const day = String(parts.day).padStart(2, "0");
  return `${day} de ${MONTH_FULL_PT[parts.month - 1] || ""}`;
}

export function formatExportPeriod(startParts, endParts) {
  const sameYear = startParts.year === endParts.year;
  const sameMonth = sameYear && startParts.month === endParts.month;

  if (sameMonth && startParts.day >= endParts.day) {
    return `${formatDayAndMonth(startParts)} de ${startParts.year}`;
  }
  if (sameMonth) {
    return `${String(startParts.day).padStart(2, "0")} a ${formatDayAndMonth(endParts)} de ${endParts.year}`;
  }
  if (sameYear) {
    return `${formatDayAndMonth(startParts)} a ${formatDayAndMonth(endParts)} de ${endParts.year}`;
  }
  return `${formatDayAndMonth(startParts)} de ${startParts.year} a ${formatDayAndMonth(endParts)} de ${endParts.year}`;
}

function endOfMonthIsoOf(parts) {
  const lastDay = new Date(Date.UTC(parts.year, parts.month, 0)).getUTCDate();
  return `${String(parts.year).padStart(4, "0")}-${String(parts.month).padStart(2, "0")}-${String(lastDay).padStart(2, "0")}`;
}

function resolveWeekdayLabel(dateIso) {
  const parts = parseIsoDateParts(dateIso);
  if (!parts) return "";
  return WEEKDAY_FULL_PT[getWeekdayIndex(dateIso)] || "";
}

export function buildMonthlyExportPayload({
  events = [],
  scopeTitle = "Escala",
  filterHint = "",
  todayIso: todayOverride,
  lastDayIso,
} = {}) {
  const todayIso = todayOverride || getTodayIsoInZone(APP_TIME_ZONE);
  const todayParts = parseIsoDateParts(todayIso);

  if (!todayParts) {
    return {
      scopeTitle,
      filterHint,
      todayIso,
      endIso: todayIso,
      periodLabel: "",
      days: [],
      hasMultipleMinistries: false,
      totalSchedules: 0,
      openSchedulesCount: 0,
    };
  }

  const endParts = parseIsoDateParts(lastDayIso);
  const endIso =
    endParts && lastDayIso >= todayIso
      ? lastDayIso
      : endOfMonthIsoOf(todayParts);
  const periodLabel = formatExportPeriod(todayParts, parseIsoDateParts(endIso));

  const inRangePublished = events
    .filter(
      (ev) =>
        Boolean(ev?.published) &&
        ev?.dateIso &&
        ev.dateIso >= todayIso &&
        ev.dateIso <= endIso,
    )
    .sort(compareScheduleEvents);

  const ministrySet = new Set();
  const daysMap = new Map();
  let openSchedulesCount = 0;

  for (const ev of inRangePublished) {
    if (ev.ministryName) {
      ministrySet.add(ev.ministryName);
    }

    const activeAssignments = (ev.assignments || []).filter(
      (person) => person?.name && person.changeStatus !== "DECLINED",
    );
    const assignedNames = activeAssignments.map((person) =>
      String(person.name).trim(),
    );
    const declinedCount = (ev.assignments || []).filter(
      (person) => person?.changeStatus === "DECLINED",
    ).length;

    const computedFree =
      typeof ev.freeSlots === "number"
        ? ev.freeSlots
        : ev.volunteersNeeded
          ? Math.max(0, ev.volunteersNeeded - assignedNames.length)
          : 0;
    const remainingSlots = ev.selfSignup ? Math.max(0, computedFree) : 0;
    const isOpenForVolunteering = Boolean(ev.selfSignup && remainingSlots > 0);

    if (isOpenForVolunteering) {
      openSchedulesCount += 1;
    }

    if (!daysMap.has(ev.dateIso)) {
      daysMap.set(ev.dateIso, {
        dateIso: ev.dateIso,
        weekdayLabel: ev.weekdayFull || resolveWeekdayLabel(ev.dateIso),
        items: [],
      });
    }

    daysMap.get(ev.dateIso).items.push({
      id: ev.id,
      time: ev.time || "--:--",
      title: ev.title || ev.name || "Evento",
      ministryName: ev.ministryName || "",
      assignedNames,
      declinedCount,
      isOpenForVolunteering,
      remainingSlots,
    });
  }

  return {
    scopeTitle: String(scopeTitle || "Escala").trim(),
    filterHint: String(filterHint || "").trim(),
    todayIso,
    endIso,
    periodLabel,
    days: [...daysMap.values()],
    hasMultipleMinistries: ministrySet.size > 1,
    totalSchedules: inRangePublished.length,
    openSchedulesCount,
  };
}

const countLabel = (count, singular, plural) =>
  count === 1 ? `1 ${singular}` : `${count} ${plural}`;

function pillsForSchedule(item) {
  const pills = item.assignedNames.map((text) => ({
    text,
    tone: item.isOpenForVolunteering ? PILL.OPEN : PILL.SOLID,
  }));

  if (item.isOpenForVolunteering) {
    const slots = countLabel(
      item.remainingSlots,
      "vaga aberta",
      "vagas abertas",
    );
    pills.push({
      text: pills.length > 0 ? `+ ${slots}` : slots,
      tone: PILL.OPEN_SLOT,
    });
  } else if (pills.length === 0) {
    pills.push({
      text: item.declinedCount > 0 ? "Substituição pendente" : "A definir",
      tone: PILL.MUTED,
    });
  }
  return pills;
}

function toDocument(payload) {
  const hasOpenSchedules = payload.openSchedulesCount > 0;
  const chips = [
    { text: countLabel(payload.totalSchedules, "escala", "escalas") },
  ];
  if (hasOpenSchedules) {
    chips.push({
      text: countLabel(
        payload.openSchedulesCount,
        "aberta para voluntariar",
        "abertas para voluntariar",
      ),
      tone: PILL.OPEN,
    });
  }

  return {
    header: {
      eyebrow: "ESCALA",
      title: payload.scopeTitle,
      period: payload.periodLabel,
      note: payload.filterHint
        ? `Filtro aplicado: "${payload.filterHint}"`
        : "",
      chips,
    },
    legend: hasOpenSchedules
      ? [
          { text: "Escalado", tone: PILL.SOLID },
          { text: "Aberta para voluntariar", tone: PILL.OPEN_SLOT },
        ]
      : [],
    days: payload.days.map((day) => ({
      dateIso: day.dateIso,
      weekdayLabel: day.weekdayLabel,
      tone: day.items.every((item) => item.isOpenForVolunteering)
        ? DAY_TONE.OPEN
        : undefined,
      items: day.items.map((item) => ({
        lead: { value: item.time },
        title: item.title,
        subtitle: payload.hasMultipleMinistries ? item.ministryName : "",
        isOpen: item.isOpenForVolunteering,
        pills: pillsForSchedule(item),
      })),
    })),
    footer: {
      url: SITE_URL,
      eyebrow: "CONFIRMAÇÃO DE ESCALA",
      heading: "Acesse a plataforma para confirmar sua escala",
      description:
        "Escaneie o QR Code ao lado ou acesse o link abaixo para confirmar sua presença ou se voluntariar nas vagas abertas.",
    },
  };
}

export function exportMonthlySchedulePng(payload) {
  const fileName = `escala-${payload.todayIso}-a-${payload.endIso}-${slugifyFilePart(payload.scopeTitle)}.png`;
  return exportBrandedPng(toDocument(payload), fileName);
}
