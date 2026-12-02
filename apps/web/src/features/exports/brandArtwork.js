import {
  RIBBONS,
  RIBBON_ARTBOARD,
  RIBBON_THICKNESS,
} from "@/components/ribbons/brandRibbons";
import {
  BRAND_BLUE,
  LOCKUP_LETTERS,
  LOCKUP_SIZE,
  MARK_BLOCKS,
} from "@/components/brand/servusBrand";

const BACKGROUND = "#05070c";
const RIBBON_FROM = "#032745";
const RIBBON_TO = "#0a1352";
const RIBBON_OPACITY = 0.85;
const RIBBON_SCALE = 0.56;
const RIBBON_TILE_OVERLAP = 60;

export const logoHeightFor = (width) =>
  (width * LOCKUP_SIZE.height) / LOCKUP_SIZE.width;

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

export function drawServusLogo(ctx, x, y, width) {
  const scale = width / LOCKUP_SIZE.width;
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(scale, scale);

  ctx.fillStyle = BRAND_BLUE;
  for (const block of MARK_BLOCKS) {
    ctx.beginPath();
    ctx.roundRect(block.x, block.y, block.width, block.height, block.radius);
    ctx.fill();
  }

  ctx.fillStyle = "#ffffff";
  for (const letter of LOCKUP_LETTERS) ctx.fill(new Path2D(letter));
  ctx.restore();
}
