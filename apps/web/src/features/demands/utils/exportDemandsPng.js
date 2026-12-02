import {
  DAY_TONE,
  LEAD_TONE,
  PILL,
  exportBrandedPng,
} from "@/features/exports/brandedDocument";
import {
  APP_TIME_ZONE,
  MONTH_FULL_PT,
  WEEKDAY_FULL_PT,
  extractDateAndTimeInZone,
  getTodayIsoInZone,
  getWeekdayIndex,
  parseIsoDateParts,
} from "@/features/schedules/utils/scheduleDates";
import { SITE_URL } from "@/lib/siteUrl";

const STATUS_LABELS = {
  ALL: "Todas",
  IN_PROGRESS: "Em progresso",
  COMPLETED: "Finalizadas",
};

function slugifyFilePart(value, fallback = "demandas") {
  return (
    String(value ?? fallback)
      .normalize("NFD")
      .replace(/[\u0300-\u036f]/g, "")
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, "-")
      .replace(/^-+|-+$/g, "") || fallback
  );
}

function formatDayAndMonth(parts) {
  const day = String(parts.day).padStart(2, "0");
  return `${day} de ${MONTH_FULL_PT[parts.month - 1] || ""}`;
}

function formatExportPeriod(startParts, endParts) {
  if (!startParts || !endParts) return "";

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

function resolveWeekdayLabel(dateIso) {
  const parts = parseIsoDateParts(dateIso);
  if (!parts) return "";
  return WEEKDAY_FULL_PT[getWeekdayIndex(dateIso)] || "";
}

function formatDeadlineDate(dueDateIso, referenceYear) {
  const parts = parseIsoDateParts(dueDateIso);
  if (!parts) return "";
  const day = String(parts.day).padStart(2, "0");
  const month = String(parts.month).padStart(2, "0");
  if (referenceYear && parts.year !== referenceYear) {
    return `${day}/${month}/${parts.year}`;
  }
  return `${day}/${month}`;
}

export function buildDemandsExportPayload({
  demands = [],
  scopeTitle = "Demandas",
  statusFilter = "ALL",
  filterHint = "",
  todayIso: todayOverride,
} = {}) {
  const todayIso = todayOverride || getTodayIsoInZone(APP_TIME_ZONE);
  const todayParts = parseIsoDateParts(todayIso);
  const referenceYear = todayParts?.year;

  const ministrySet = new Set();
  const daysMap = new Map();
  let inProgressCount = 0;
  let completedCount = 0;

  for (const demand of Array.isArray(demands) ? demands : []) {
    if (!demand) continue;

    const ministryName = String(demand.department?.name || "").trim();
    if (ministryName) {
      ministrySet.add(ministryName);
    }

    const extractedCreated = demand.createdAt
      ? extractDateAndTimeInZone(demand.createdAt, APP_TIME_ZONE).dateIso
      : "";
    const createdDateIso = parseIsoDateParts(extractedCreated)
      ? extractedCreated
      : todayIso;

    const extractedDue = demand.dueAt
      ? extractDateAndTimeInZone(demand.dueAt, APP_TIME_ZONE).dateIso
      : "";
    const dueDateIso = parseIsoDateParts(extractedDue) ? extractedDue : "";
    const dueDateLabel = dueDateIso
      ? formatDeadlineDate(dueDateIso, referenceYear)
      : "Sem prazo";

    const isCompleted = demand.status === "COMPLETED";
    if (isCompleted) {
      completedCount += 1;
    } else {
      inProgressCount += 1;
    }

    const isOverdue =
      !isCompleted && Boolean(dueDateIso) && dueDateIso < todayIso;

    const assigneeNames = (
      Array.isArray(demand.assignees) ? demand.assignees : []
    )
      .filter((person) => person?.name && person.role !== "DEVELOPER")
      .map((person) => String(person.name).trim())
      .filter(Boolean);

    if (!daysMap.has(createdDateIso)) {
      daysMap.set(createdDateIso, {
        dateIso: createdDateIso,
        weekdayLabel: resolveWeekdayLabel(createdDateIso),
        items: [],
      });
    }

    daysMap.get(createdDateIso).items.push({
      id: demand.id,
      title: String(demand.title || "Demanda").trim(),
      ministryName,
      dueDateIso,
      dueDateLabel,
      isCompleted,
      isOverdue,
      assigneeNames,
    });
  }

  const days = [...daysMap.values()].sort((a, b) =>
    a.dateIso.localeCompare(b.dateIso),
  );

  for (const day of days) {
    day.items.sort((a, b) => {
      if (a.isCompleted !== b.isCompleted) {
        return Number(a.isCompleted) - Number(b.isCompleted);
      }
      const dueCmp = (a.dueDateIso || "9999-12-31").localeCompare(
        b.dueDateIso || "9999-12-31",
      );
      if (dueCmp !== 0) return dueCmp;
      return a.title.localeCompare(b.title, "pt-BR");
    });
  }

  const firstParts =
    days.length > 0 ? parseIsoDateParts(days[0].dateIso) : todayParts;
  const lastParts =
    days.length > 0
      ? parseIsoDateParts(days[days.length - 1].dateIso)
      : todayParts;

  const periodLabel = formatExportPeriod(firstParts, lastParts);
  const normalizedStatus = STATUS_LABELS[statusFilter] ? statusFilter : "ALL";

  return {
    scopeTitle: String(scopeTitle || "Demandas").trim(),
    statusFilter: normalizedStatus,
    statusLabel: STATUS_LABELS[normalizedStatus],
    filterHint: String(filterHint || "").trim(),
    todayIso,
    periodLabel,
    days,
    hasMultipleMinistries: ministrySet.size > 1,
    totalDemands: inProgressCount + completedCount,
    inProgressCount,
    completedCount,
  };
}

function drawRoundedRectPath(ctx, x, y, width, height, radius) {
  const r = Math.max(0, Math.min(radius, width / 2, height / 2));
  ctx.beginPath();
  if (typeof ctx.roundRect === "function") {
    ctx.roundRect(x, y, width, height, r);
    return;
  }
  ctx.moveTo(x + r, y);
  ctx.lineTo(x + width - r, y);
  ctx.arcTo(x + width, y, x + width, y + r, r);
  ctx.lineTo(x + width, y + height - r);
  ctx.arcTo(x + width, y + height, x + width - r, y + height, r);
  ctx.lineTo(x + r, y + height);
  ctx.arcTo(x, y + height, x, y + height - r, r);
  ctx.lineTo(x, y + r);
  ctx.arcTo(x, y, x + r, y, r);
  ctx.closePath();
}

function fillRoundedRect(ctx, x, y, w, h, r, fillStyle) {
  drawRoundedRectPath(ctx, x, y, w, h, r);
  ctx.fillStyle = fillStyle;
  ctx.fill();
}

function strokeRoundedRect(
  ctx,
  x,
  y,
  w,
  h,
  r,
  strokeStyle,
  lineWidth = 1,
  dash = [],
) {
  ctx.save();
  drawRoundedRectPath(ctx, x, y, w, h, r);
  ctx.strokeStyle = strokeStyle;
  ctx.lineWidth = lineWidth;
  if (dash.length > 0) {
    ctx.setLineDash(dash);
  }
  ctx.stroke();
  ctx.restore();
}

function wrapLines(ctx, text, maxWidth) {
  const words = String(text ?? "")
    .trim()
    .split(/\s+/)
    .filter(Boolean);
  if (words.length === 0) return [];

  const lines = [];
  let current = words[0];

  for (let i = 1; i < words.length; i += 1) {
    const candidate = `${current} ${words[i]}`;
    if (ctx.measureText(candidate).width <= maxWidth) {
      current = candidate;
    } else {
      lines.push(current);
      current = words[i];
    }
  }
  lines.push(current);
  return lines;
}

function truncateText(ctx, text, maxWidth) {
  const raw = String(text ?? "");
  if (ctx.measureText(raw).width <= maxWidth) return raw;
  const ellipsis = "…";
  let trimmed = raw;
  while (
    trimmed.length > 1 &&
    ctx.measureText(`${trimmed}${ellipsis}`).width > maxWidth
  ) {
    trimmed = trimmed.slice(0, -1);
  }
  return `${trimmed.trimEnd()}${ellipsis}`;
}

function layoutPillsRightAligned(
  ctx,
  pills,
  rightEdgeX,
  maxWidth,
  rowGap = 6,
  colGap = 6,
  pillHeight = 26,
) {
  if (pills.length === 0) {
    return { placed: [], totalHeight: 0 };
  }

  const lines = [];
  let currentLine = [];
  let currentLineW = 0;

  for (const pill of pills) {
    ctx.font = fontSpec(pill.weight || 600, pill.fontSize || 12.5);
    const padX = pill.padX ?? 12;
    const width = Math.min(
      maxWidth,
      Math.ceil(ctx.measureText(pill.text).width + padX * 2),
    );
    const nextW =
      currentLine.length === 0 ? width : currentLineW + colGap + width;

    if (currentLine.length > 0 && nextW > maxWidth) {
      lines.push({ items: currentLine, totalW: currentLineW });
      currentLine = [{ ...pill, width, padX }];
      currentLineW = width;
    } else {
      currentLine.push({ ...pill, width, padX });
      currentLineW = nextW;
    }
  }

  if (currentLine.length > 0) {
    lines.push({ items: currentLine, totalW: currentLineW });
  }

  const placed = [];
  let yOffset = 0;

  for (const line of lines) {
    let cursorX = rightEdgeX - line.totalW;
    for (const pill of line.items) {
      placed.push({
        ...pill,
        x: cursorX,
        yOffset,
        height: pillHeight,
      });
      cursorX += pill.width + colGap;
    }
    yOffset += pillHeight + rowGap;
  }

  return {
    placed,
    totalHeight: lines.length * pillHeight + (lines.length - 1) * rowGap,
  };
}

const DEADLINE_COLUMN_WIDTH = 86;

const countLabel = (count, singular, plural) =>
  count === 1 ? `1 ${singular}` : `${count} ${plural}`;

function deadlineOf(item) {
  if (!item.dueDateIso) return { value: "Sem prazo", tone: LEAD_TONE.MUTED };
  return {
    label: item.isOverdue ? "ATRASADA" : "PRAZO",
    value: item.dueDateLabel,
    tone: item.isOverdue ? LEAD_TONE.ALERT : undefined,
  };
}

function pillsForDemand(item) {
  if (item.assigneeNames.length === 0) {
    return [{ text: "Sem responsável", tone: PILL.MUTED }];
  }
  return item.assigneeNames.map((text) => ({ text, tone: PILL.SOLID }));
}

function summaryChips(payload) {
  const chips = [
    { text: countLabel(payload.totalDemands, "demanda", "demandas") },
  ];
  if (
    payload.inProgressCount > 0 &&
    (payload.statusFilter === "ALL" || payload.completedCount > 0)
  ) {
    chips.push({
      text: `${payload.inProgressCount} em progresso`,
      tone: PILL.MUTED,
    });
  }
  if (payload.completedCount > 0) {
    chips.push({
      text: countLabel(payload.completedCount, "finalizada", "finalizadas"),
      tone: PILL.DONE,
    });
  }
  return chips;
}

function periodWithStatus(payload) {
  if (payload.statusFilter === "ALL") return payload.periodLabel;
  const status = `Status: ${payload.statusLabel}`;
  return payload.periodLabel ? `${payload.periodLabel}  ·  ${status}` : status;
}

function toDocument(payload) {
  return {
    leadWidth: DEADLINE_COLUMN_WIDTH,
    header: {
      eyebrow: "DEMANDAS",
      title: payload.scopeTitle,
      period: periodWithStatus(payload),
      note: payload.filterHint ? `Busca aplicada: "${payload.filterHint}"` : "",
      chips: summaryChips(payload),
    },
    legend: [],
    days: payload.days.map((day) => ({
      dateIso: day.dateIso,
      weekdayLabel: day.weekdayLabel,
      tone: day.items.every((item) => item.isCompleted)
        ? DAY_TONE.DONE
        : undefined,
      items: day.items.map((item) => ({
        lead: deadlineOf(item),
        title: item.title,
        subtitle: payload.hasMultipleMinistries ? item.ministryName : "",
        isOpen: false,
        badge: item.isCompleted
          ? { text: "Finalizada", tone: PILL.DONE }
          : { text: "Em progresso", tone: PILL.MUTED },
        pills: pillsForDemand(item),
      })),
    })),
    footer: {
      url: SITE_URL,
      eyebrow: "PAINEL DE DEMANDAS",
      heading: "Acesse a plataforma para acompanhar as demandas",
      description:
        "Escaneie o QR Code ao lado ou acesse o link abaixo para ver detalhes, atualizar prazos ou finalizar suas entregas.",
    },
  };
}

export function exportDemandsPng(payload) {
  const statusSuffix =
    payload.statusFilter !== "ALL"
      ? `-${slugifyFilePart(payload.statusLabel)}`
      : "";
  const fileName = `demandas-${payload.todayIso}-${slugifyFilePart(payload.scopeTitle)}${statusSuffix}.png`;
  return exportBrandedPng(toDocument(payload), fileName);
}
