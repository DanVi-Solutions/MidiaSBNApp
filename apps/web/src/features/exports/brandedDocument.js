import { generateQrMatrix } from "@/features/schedules/utils/qrCode";
import {
  MONTH_FULL_PT,
  parseIsoDateParts,
} from "@/features/schedules/utils/scheduleDates";
import {
  drawBrandBackground,
  drawServusLogo,
  logoHeightFor,
} from "@/features/exports/brandArtwork";
import {
  fillRoundedRect,
  fontSpec,
  loadDocumentFonts,
  roundedRect,
  strokeRoundedRect,
  truncateText,
  wrapLines,
} from "@/features/exports/canvasPrimitives";

const PAGE_WIDTH = 860;
const PAD_X = 32;
const PAD_Y = 36;
const CONTENT_WIDTH = PAGE_WIDTH - PAD_X * 2;
const PIXEL_RATIO = 2;
const MAX_CANVAS_PIXELS = 16_000_000;

const COLOR = {
  white: "#ffffff",
  ink: "#f3f6fc",
  inkSoft: "#b9c6dd",
  inkMuted: "#8fa0bf",
  sky: "#6cb0ff",
  blue: "#1570f2",
  blueDeep: "#0a48b8",
  card: "rgba(11, 18, 34, 0.74)",
  cardBorder: "rgba(128, 170, 255, 0.2)",
  divider: "rgba(128, 170, 255, 0.14)",
  amberInk: "#ffd27a",
  amberLine: "#c9923a",
  amberRow: "rgba(255, 184, 77, 0.1)",
  amberTop: "#c98a1f",
  amberBottom: "#8a5a0c",
  greenTop: "#1f8a57",
  greenBottom: "#0f5c37",
  alert: "#ff8f80",
  qrInk: "#05070c",
};

const PILL_STYLE = {
  solid: {
    fill: "rgba(45, 125, 255, 0.24)",
    border: "rgba(108, 176, 255, 0.45)",
    ink: "#e4efff",
  },
  muted: {
    fill: "rgba(255, 255, 255, 0.05)",
    border: "rgba(255, 255, 255, 0.16)",
    ink: COLOR.inkMuted,
  },
  open: {
    fill: "rgba(255, 184, 77, 0.14)",
    border: "rgba(255, 196, 102, 0.4)",
    ink: "#ffe6b8",
  },
  done: {
    fill: "rgba(46, 190, 120, 0.14)",
    border: "rgba(92, 214, 150, 0.42)",
    ink: "#b9f2d3",
  },
  openSlot: {
    fill: "rgba(255, 184, 77, 0.06)",
    border: COLOR.amberLine,
    ink: COLOR.amberInk,
    dash: [4, 3],
  },
};

export const PILL = Object.freeze({
  SOLID: "solid",
  MUTED: "muted",
  OPEN: "open",
  OPEN_SLOT: "openSlot",
  DONE: "done",
});

export const DAY_TONE = Object.freeze({ OPEN: "open", DONE: "done" });

export const LEAD_TONE = Object.freeze({ ALERT: "alert", MUTED: "muted" });

const DAY_GRADIENT = {
  [DAY_TONE.OPEN]: [COLOR.amberTop, COLOR.amberBottom],
  [DAY_TONE.DONE]: [COLOR.greenTop, COLOR.greenBottom],
};

const LEAD_COLOR = {
  [LEAD_TONE.ALERT]: COLOR.alert,
  [LEAD_TONE.MUTED]: COLOR.inkMuted,
};

const CARD_RADIUS = 18;
const CARD_GAP = 12;
const DATE_WIDTH = 104;
const ROW = { padX: 18, padY: 9, titleWidth: 226, gap: 14 };
const DEFAULT_LEAD_WIDTH = 52;
const BADGE = { height: 22, gap: 7, padX: 9 };
const PILL_SIZE = { height: 26, padX: 12, gap: 6 };
const TITLE_LINE = 20;
const SUBTITLE_LINE = 17;
const ROW_TEXT_OFFSET = 6;
const MIN_ROW_CONTENT = 26;
const MIN_DAY_HEIGHT = 92;
const DAY_PAD_Y = 9;

function drawTextLines(ctx, lines, x, y, lineHeight) {
  lines.forEach((line, index) => ctx.fillText(line, x, y + index * lineHeight));
  return y + lines.length * lineHeight;
}

function drawChip(ctx, { text, tone = PILL.SOLID }, x, y) {
  const style = PILL_STYLE[tone];
  ctx.font = fontSpec(600, 13);
  const width = Math.ceil(ctx.measureText(text).width + 28);
  fillRoundedRect(ctx, x, y, width, 30, 15, style.fill);
  strokeRoundedRect(ctx, x, y, width, 30, 15, { color: style.border });
  ctx.fillStyle = style.ink;
  ctx.textBaseline = "middle";
  ctx.fillText(text, x + 14, y + 15.5);
  ctx.textBaseline = "top";
  return width;
}

function renderHeader(ctx, header, top, draw) {
  const logoWidth = 190;
  const logoHeight = logoHeightFor(logoWidth);

  ctx.font = fontSpec(800, 42);
  const titleLines = wrapLines(ctx, header.title, CONTENT_WIDTH);
  ctx.font = fontSpec(500, 13.5);
  const noteLines = header.note
    ? wrapLines(ctx, header.note, CONTENT_WIDTH)
    : [];

  const eyebrowTop = top + logoHeight + 34;
  const titleTop = eyebrowTop + 24;
  const periodTop = titleTop + titleLines.length * 48 + 6;
  const noteTop = periodTop + 28;
  const chipsTop = noteTop + noteLines.length * 19 + 10;
  const bottom = chipsTop + 30;
  if (!draw) return bottom;

  ctx.textBaseline = "top";
  drawServusLogo(ctx, PAD_X, top, logoWidth);
  ctx.font = fontSpec(700, 12.5);
  ctx.fillStyle = COLOR.sky;
  ctx.fillText(header.eyebrow, PAD_X, eyebrowTop);
  ctx.font = fontSpec(800, 42);
  ctx.fillStyle = COLOR.white;
  drawTextLines(ctx, titleLines, PAD_X, titleTop, 48);
  ctx.font = fontSpec(600, 18);
  ctx.fillStyle = COLOR.inkSoft;
  ctx.fillText(header.period, PAD_X, periodTop);
  ctx.font = fontSpec(500, 13.5);
  ctx.fillStyle = COLOR.inkMuted;
  drawTextLines(ctx, noteLines, PAD_X, noteTop, 19);

  let chipX = PAD_X;
  for (const chip of header.chips) {
    chipX += drawChip(ctx, chip, chipX, chipsTop) + 8;
  }
  return bottom;
}

function layoutPills(ctx, pills, maxWidth) {
  ctx.font = fontSpec(600, 12.5);
  const lines = [];
  for (const pill of pills) {
    const natural = Math.ceil(
      ctx.measureText(pill.text).width + PILL_SIZE.padX * 2,
    );
    const width = Math.min(maxWidth, natural);
    const line = lines.at(-1);
    if (line && line.width + PILL_SIZE.gap + width <= maxWidth) {
      line.items.push({ ...pill, width });
      line.width += PILL_SIZE.gap + width;
    } else {
      lines.push({ items: [{ ...pill, width }], width });
    }
  }
  const lineStep = PILL_SIZE.height + PILL_SIZE.gap;
  return {
    lines,
    height: Math.max(0, lines.length * lineStep - PILL_SIZE.gap),
  };
}

function drawPills(ctx, { lines }, rightX, top) {
  const { height, padX, gap } = PILL_SIZE;
  ctx.font = fontSpec(600, 12.5);
  ctx.textBaseline = "middle";
  lines.forEach((line, index) => {
    let x = rightX - line.width;
    const y = top + index * (height + gap);
    for (const pill of line.items) {
      const style = PILL_STYLE[pill.tone];
      fillRoundedRect(ctx, x, y, pill.width, height, height / 2, style.fill);
      strokeRoundedRect(ctx, x, y, pill.width, height, height / 2, {
        color: style.border,
        dash: style.dash,
      });
      ctx.fillStyle = style.ink;
      ctx.fillText(
        truncateText(ctx, pill.text, pill.width - padX * 2 + 1),
        x + padX,
        y + height / 2 + 0.5,
      );
      x += pill.width + gap;
    }
  });
  ctx.textBaseline = "top";
}

function layoutRow(ctx, item, { hasPills, leadWidth }) {
  const innerWidth = CONTENT_WIDTH - DATE_WIDTH - ROW.padX * 2;
  const afterLead = innerWidth - leadWidth - ROW.gap;
  const titleWidth = hasPills ? ROW.titleWidth : afterLead;

  ctx.font = fontSpec(650, 15);
  const titleLines = wrapLines(ctx, item.title, titleWidth).map((line) =>
    truncateText(ctx, line, titleWidth),
  );
  const textHeight =
    Math.max(1, titleLines.length) * TITLE_LINE +
    (item.subtitle ? SUBTITLE_LINE : 0) +
    (item.badge ? BADGE.gap + BADGE.height : 0);
  const pills = layoutPills(ctx, item.pills, afterLead - titleWidth - ROW.gap);
  const leadHeight = item.lead.label ? 34 : 0;
  const contentHeight = Math.max(
    MIN_ROW_CONTENT,
    textHeight,
    pills.height,
    leadHeight,
  );
  return {
    item,
    titleLines,
    titleWidth,
    leadWidth,
    pills,
    height: contentHeight + ROW.padY * 2,
  };
}

function drawRow(ctx, row, x, y, hasDivider) {
  const { item } = row;
  const width = CONTENT_WIDTH - DATE_WIDTH;

  if (item.isOpen) {
    const box = [x + 8, y + 2, width - 16, row.height - 4, 11];
    fillRoundedRect(ctx, ...box, COLOR.amberRow);
    strokeRoundedRect(ctx, ...box, { color: COLOR.amberLine, dash: [5, 4] });
  } else if (hasDivider) {
    ctx.fillStyle = COLOR.divider;
    ctx.fillRect(x + ROW.padX, y, width - ROW.padX * 2, 1);
  }

  const top = y + ROW.padY;
  const titleX = x + ROW.padX + row.leadWidth + ROW.gap;
  drawLead(ctx, item, x + ROW.padX, top);

  ctx.font = fontSpec(650, 15);
  ctx.fillStyle = COLOR.ink;
  const subtitleY = drawTextLines(
    ctx,
    row.titleLines,
    titleX,
    top + ROW_TEXT_OFFSET,
    TITLE_LINE,
  );
  if (item.subtitle) {
    ctx.font = fontSpec(500, 12.5);
    ctx.fillStyle = COLOR.inkMuted;
    ctx.fillText(
      truncateText(ctx, item.subtitle, row.titleWidth),
      titleX,
      subtitleY - 1,
    );
  }
  if (item.badge) {
    const badgeTop =
      subtitleY + (item.subtitle ? SUBTITLE_LINE : 0) + BADGE.gap - 2;
    drawBadge(ctx, item.badge, titleX, badgeTop);
  }
  drawPills(ctx, row.pills, x + width - ROW.padX, top);
}

function drawLead(ctx, { lead, isOpen }, x, top) {
  const color = isOpen ? COLOR.amberInk : (LEAD_COLOR[lead.tone] ?? COLOR.sky);
  ctx.textBaseline = "top";
  ctx.fillStyle = color;
  if (!lead.label) {
    ctx.font = fontSpec(700, 15);
    ctx.fillText(lead.value, x, top + ROW_TEXT_OFFSET);
    return;
  }
  ctx.font = fontSpec(700, 10.5);
  ctx.fillText(lead.label, x, top + 2);
  ctx.font = fontSpec(700, 15);
  ctx.fillText(lead.value, x, top + 16);
}

function drawBadge(ctx, { text, tone }, x, top) {
  const style = PILL_STYLE[tone];
  ctx.font = fontSpec(700, 11.5);
  const width = Math.ceil(ctx.measureText(text).width + BADGE.padX * 2);
  const radius = BADGE.height / 2;
  fillRoundedRect(ctx, x, top, width, BADGE.height, radius, style.fill);
  strokeRoundedRect(ctx, x, top, width, BADGE.height, radius, {
    color: style.border,
  });
  ctx.fillStyle = style.ink;
  ctx.textBaseline = "middle";
  ctx.fillText(text, x + BADGE.padX, top + BADGE.height / 2 + 0.5);
  ctx.textBaseline = "top";
}

function drawDate(ctx, day, top, height) {
  const { day: dayNumber, month } = parseIsoDateParts(day.dateIso);
  const [from, to] = DAY_GRADIENT[day.tone] ?? [COLOR.blue, COLOR.blueDeep];
  const gradient = ctx.createLinearGradient(0, top, 0, top + height);
  gradient.addColorStop(0, from);
  gradient.addColorStop(1, to);
  ctx.fillStyle = gradient;
  ctx.fillRect(PAD_X, top, DATE_WIDTH, height);

  const centerX = PAD_X + DATE_WIDTH / 2;
  const centerY = top + height / 2;
  ctx.fillStyle = COLOR.white;
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.font = fontSpec(800, 34);
  ctx.fillText(String(dayNumber).padStart(2, "0"), centerX, centerY - 15);
  ctx.font = fontSpec(700, 13);
  ctx.fillText(
    MONTH_FULL_PT[month - 1].slice(0, 3).toUpperCase(),
    centerX,
    centerY + 12,
  );
  ctx.font = fontSpec(500, 12.5);
  ctx.fillText(day.weekdayLabel, centerX, centerY + 30);
  ctx.textAlign = "left";
  ctx.textBaseline = "top";
}

function renderDay(ctx, day, top, rowLayout, draw) {
  const rows = day.items.map((item) => layoutRow(ctx, item, rowLayout));
  const rowsHeight = rows.reduce((sum, row) => sum + row.height, 0);
  const height = Math.max(MIN_DAY_HEIGHT, rowsHeight + DAY_PAD_Y * 2);
  const bottom = top + height;
  if (!draw) return bottom;

  ctx.save();
  roundedRect(ctx, PAD_X, top, CONTENT_WIDTH, height, CARD_RADIUS);
  ctx.clip();
  ctx.fillStyle = COLOR.card;
  ctx.fillRect(PAD_X, top, CONTENT_WIDTH, height);
  drawDate(ctx, day, top, height);
  ctx.restore();
  strokeRoundedRect(ctx, PAD_X, top, CONTENT_WIDTH, height, CARD_RADIUS, {
    color: COLOR.cardBorder,
  });

  let rowY = top + (height - rowsHeight) / 2;
  rows.forEach((row, index) => {
    const followsPlainRow = index > 0 && !rows[index - 1].item.isOpen;
    drawRow(ctx, row, PAD_X + DATE_WIDTH, rowY, followsPlainRow);
    rowY += row.height;
  });
  return bottom;
}

function renderLegend(ctx, legend, top, draw) {
  const height = 26;
  if (!draw) return top + height;

  let x = PAD_X;
  ctx.textBaseline = "middle";
  for (const { text, tone } of legend) {
    const style = PILL_STYLE[tone];
    const swatch = [x, top + 6, 24, 14, 7];
    fillRoundedRect(ctx, ...swatch, style.fill);
    strokeRoundedRect(ctx, ...swatch, {
      color: style.border,
      dash: style.dash,
    });
    ctx.font = fontSpec(600, 13);
    ctx.fillStyle = COLOR.inkSoft;
    ctx.fillText(text, x + 33, top + 13.5);
    x += 33 + ctx.measureText(text).width + 26;
  }
  ctx.textBaseline = "top";
  return top + height;
}

const snapToPixel = (value) => Math.round(value * PIXEL_RATIO) / PIXEL_RATIO;

function drawQrCode(ctx, url, x, y, size) {
  const { modules, size: count } = generateQrMatrix(url);
  const moduleSize =
    Math.floor(((size - 20) * PIXEL_RATIO) / count) / PIXEL_RATIO;
  const margin = (size - moduleSize * count) / 2;
  const originX = snapToPixel(x + margin);
  const originY = snapToPixel(y + margin);

  fillRoundedRect(ctx, x, y, size, size, 16, COLOR.white);
  ctx.fillStyle = COLOR.qrInk;
  modules.forEach((line, row) =>
    line.forEach((isDark, column) => {
      if (!isDark) return;
      ctx.fillRect(
        originX + column * moduleSize,
        originY + row * moduleSize,
        moduleSize,
        moduleSize,
      );
    }),
  );
}

function renderQrFooter(ctx, footer, top, draw) {
  const pad = 26;
  const qrSize = 148;
  const textWidth = CONTENT_WIDTH - pad * 2 - qrSize - 28;

  ctx.font = fontSpec(700, 21);
  const headingLines = wrapLines(ctx, footer.heading, textWidth);
  ctx.font = fontSpec(500, 14);
  const descriptionLines = wrapLines(ctx, footer.description, textWidth);
  const textHeight =
    22 + headingLines.length * 27 + 8 + descriptionLines.length * 20 + 14 + 20;
  const height = Math.max(qrSize, textHeight) + pad * 2;
  if (!draw) return top + height;

  const gradient = ctx.createLinearGradient(
    PAD_X,
    top,
    PAD_X + CONTENT_WIDTH,
    top + height,
  );
  gradient.addColorStop(0, "#0b3f9c");
  gradient.addColorStop(1, "#0a1f55");
  const box = [PAD_X, top, CONTENT_WIDTH, height, 22];
  fillRoundedRect(ctx, ...box, gradient);
  strokeRoundedRect(ctx, ...box, { color: "rgba(140, 185, 255, 0.35)" });

  const textX = PAD_X + pad;
  let y = top + (height - textHeight) / 2;
  ctx.textBaseline = "top";
  ctx.font = fontSpec(700, 12.5);
  ctx.fillStyle = "#a9cfff";
  ctx.fillText(footer.eyebrow, textX, y);
  ctx.font = fontSpec(700, 21);
  ctx.fillStyle = COLOR.white;
  y = drawTextLines(ctx, headingLines, textX, y + 22, 27);
  ctx.font = fontSpec(500, 14);
  ctx.fillStyle = "#cfdcf3";
  y = drawTextLines(ctx, descriptionLines, textX, y + 8, 20);
  ctx.font = fontSpec(700, 15.5);
  ctx.fillStyle = COLOR.white;
  ctx.fillText(
    footer.url.replace(/^https?:\/\//, "").replace(/\/$/, ""),
    textX,
    y + 14,
  );

  drawQrCode(
    ctx,
    footer.url,
    PAD_X + CONTENT_WIDTH - pad - qrSize,
    top + (height - qrSize) / 2,
    qrSize,
  );
  return top + height;
}

function renderDocument(
  ctx,
  { header, legend, days, footer, leadWidth = DEFAULT_LEAD_WIDTH },
  { draw },
) {
  const rowLayout = {
    leadWidth,
    hasPills: days.some((day) =>
      day.items.some((item) => item.pills.length > 0),
    ),
  };

  let y = renderHeader(ctx, header, PAD_Y, draw) + 22;
  if (legend.length > 0) y = renderLegend(ctx, legend, y, draw) + 14;
  for (const day of days) {
    y = renderDay(ctx, day, y, rowLayout, draw) + CARD_GAP;
  }
  return renderQrFooter(ctx, footer, y + 6, draw) + PAD_Y;
}

const pixelRatioFor = (height) =>
  Math.min(PIXEL_RATIO, Math.sqrt(MAX_CANVAS_PIXELS / (PAGE_WIDTH * height)));

function canvasToBlob(canvas) {
  return new Promise((resolve) => canvas.toBlob(resolve, "image/png"));
}

function downloadFile(href, fileName) {
  const link = document.createElement("a");
  link.href = href;
  link.download = fileName;
  document.body.appendChild(link);
  link.click();
  link.remove();
}

export async function exportBrandedPng(content, fileName) {
  await loadDocumentFonts();

  const canvas = document.createElement("canvas");
  const ctx = canvas.getContext("2d");
  if (!ctx) {
    throw new Error("Não foi possível inicializar a geração da imagem.");
  }

  const height = Math.ceil(renderDocument(ctx, content, { draw: false }));
  const pixelRatio = pixelRatioFor(height);
  canvas.width = Math.floor(PAGE_WIDTH * pixelRatio);
  canvas.height = Math.floor(height * pixelRatio);
  ctx.scale(pixelRatio, pixelRatio);

  drawBrandBackground(ctx, PAGE_WIDTH, height);
  renderDocument(ctx, content, { draw: true });

  const blob = await canvasToBlob(canvas);
  if (!blob) throw new Error("Não foi possível gerar a imagem.");

  const url = URL.createObjectURL(blob);
  downloadFile(url, fileName);
  window.setTimeout(() => URL.revokeObjectURL(url), 1000);
  return fileName;
}
