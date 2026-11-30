import {
  RIBBONS,
  RIBBON_ARTBOARD,
  RIBBON_THICKNESS,
} from "@/components/ribbons/brandRibbons";
import {
  BACK_BAND,
  BRAND_BLUE,
  CROSS_BAR,
  CROSS_SHADOW,
  CROSS_UPRIGHT,
  LETTER_SHADOW,
  LETTER_SHADOW_AREA,
  RIBBON,
  RIBBON_SHADOW,
  UPPER_CURVE,
  WORD_LETTERS,
} from "@/components/splash/servusLogoPaths";

const BACKGROUND = "#05070c";
const RIBBON_FROM = "#032745";
const RIBBON_TO = "#0a1352";
const RIBBON_OPACITY = 0.85;
const RIBBON_SCALE = 0.56;
const RIBBON_TILE_OVERLAP = 60;
const LOGO_SIZE = Object.freeze({ width: 1498, height: 481 });

export const logoHeightFor = (width) =>
  (width * LOGO_SIZE.height) / LOGO_SIZE.width;

function drawRibbonTile(ctx, width, top, isMirrored) {
  const tileWidth = RIBBON_ARTBOARD.width * RIBBON_SCALE;
  const gradient = ctx.createLinearGradient(0, 0, RIBBON_ARTBOARD.width, 0);
  gradient.addColorStop(0, RIBBON_FROM);
  gradient.addColorStop(1, RIBBON_TO);

  ctx.save();
  ctx.translate(isMirrored ? width : 0, top);
  ctx.scale(isMirrored ? -RIBBON_SCALE : RIBBON_SCALE, RIBBON_SCALE);
  ctx.translate((width - tileWidth) / RIBBON_SCALE, 0);
  ctx.globalAlpha = RIBBON_OPACITY;
  ctx.strokeStyle = gradient;
  ctx.lineWidth = RIBBON_THICKNESS;
  for (const ribbon of RIBBONS) ctx.stroke(new Path2D(ribbon));
  ctx.restore();
}

export function drawBrandBackground(ctx, width, height) {
  ctx.fillStyle = BACKGROUND;
  ctx.fillRect(0, 0, width, height);

  const tileHeight =
    RIBBON_ARTBOARD.height * RIBBON_SCALE - RIBBON_TILE_OVERLAP;
  for (let tile = 0; tile * tileHeight < height; tile += 1) {
    drawRibbonTile(ctx, width, tile * tileHeight, tile % 2 === 1);
  }
}

function shadowGradient(ctx, { x1, y1, x2, y2 }, rgb, opacity) {
  const gradient = ctx.createLinearGradient(x1, y1, x2, y2);
  gradient.addColorStop(0, `rgba(${rgb}, ${opacity})`);
  gradient.addColorStop(1, `rgba(${rgb}, 0)`);
  return gradient;
}

export function drawServusLogo(ctx, x, y, width) {
  const fill = (path, style) => {
    ctx.fillStyle = style;
    ctx.fill(new Path2D(path));
  };

  ctx.save();
  ctx.translate(x, y);
  ctx.scale(width / LOGO_SIZE.width, width / LOGO_SIZE.width);

  for (const letter of WORD_LETTERS) fill(letter, "#ffffff");
  ctx.save();
  ctx.clip(new Path2D(LETTER_SHADOW_AREA));
  fill(
    WORD_LETTERS[0],
    shadowGradient(ctx, LETTER_SHADOW, "36, 80, 158", 0.76),
  );
  ctx.restore();

  fill(UPPER_CURVE, BRAND_BLUE);
  fill(BACK_BAND, BRAND_BLUE);
  fill(BACK_BAND, shadowGradient(ctx, CROSS_SHADOW, "10, 38, 115", 1));
  fill(BACK_BAND, shadowGradient(ctx, RIBBON_SHADOW, "10, 40, 125", 1));
  for (const path of [CROSS_UPRIGHT, CROSS_BAR, RIBBON]) fill(path, BRAND_BLUE);

  ctx.restore();
}
