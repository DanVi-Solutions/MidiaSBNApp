const FALLBACK_FONTS =
  'system-ui, -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif';

let fontStack = FALLBACK_FONTS;

export async function loadDocumentFonts() {
  const brandFont = window
    .getComputedStyle(document.documentElement)
    .getPropertyValue("--font-geist-sans")
    .trim();
  fontStack = brandFont ? `${brandFont}, ${FALLBACK_FONTS}` : FALLBACK_FONTS;

  const weights = [500, 600, 700, 800].map((weight) =>
    document.fonts?.load(fontSpec(weight, 16)),
  );
  await Promise.race([
    Promise.allSettled(weights),
    new Promise((resolve) => window.setTimeout(resolve, 800)),
  ]);
}

export function fontSpec(weight, sizePx) {
  return `${weight} ${sizePx}px ${fontStack}`;
}

export function roundedRect(ctx, x, y, width, height, radius) {
  const r = Math.max(0, Math.min(radius, width / 2, height / 2));
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + width, y, x + width, y + height, r);
  ctx.arcTo(x + width, y + height, x, y + height, r);
  ctx.arcTo(x, y + height, x, y, r);
  ctx.arcTo(x, y, x + width, y, r);
  ctx.closePath();
}

export function fillRoundedRect(ctx, x, y, width, height, radius, fill) {
  roundedRect(ctx, x, y, width, height, radius);
  ctx.fillStyle = fill;
  ctx.fill();
}

export function strokeRoundedRect(
  ctx,
  x,
  y,
  width,
  height,
  radius,
  { color, lineWidth = 1, dash = [] },
) {
  const inset = lineWidth / 2;
  ctx.save();
  roundedRect(
    ctx,
    x + inset,
    y + inset,
    width - lineWidth,
    height - lineWidth,
    radius - inset,
  );
  ctx.strokeStyle = color;
  ctx.lineWidth = lineWidth;
  ctx.setLineDash(dash);
  ctx.stroke();
  ctx.restore();
}

export function wrapLines(ctx, text, maxWidth) {
  const words = String(text ?? "")
    .trim()
    .split(/\s+/)
    .filter(Boolean);
  const lines = [];
  for (const word of words) {
    const candidate = lines.length ? `${lines.at(-1)} ${word}` : word;
    if (lines.length && ctx.measureText(candidate).width <= maxWidth) {
      lines[lines.length - 1] = candidate;
    } else {
      lines.push(word);
    }
  }
  return lines;
}

export function truncateText(ctx, text, maxWidth) {
  const raw = String(text ?? "");
  if (ctx.measureText(raw).width <= maxWidth) return raw;
  let trimmed = raw;
  while (
    trimmed.length > 1 &&
    ctx.measureText(`${trimmed}…`).width > maxWidth
  ) {
    trimmed = trimmed.slice(0, -1);
  }
  return `${trimmed.trimEnd()}…`;
}
