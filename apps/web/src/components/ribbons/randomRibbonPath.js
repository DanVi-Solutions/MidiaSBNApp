const EDGES = ["top", "right", "bottom", "left"];
const TURN = Math.PI * 2;
const LOOP_CHANCE = 0.3;

const between = (min, max) => min + Math.random() * (max - min);
const pick = (list) => list[Math.floor(Math.random() * list.length)];
const clamp = (value, limit) => Math.max(-limit, Math.min(limit, value));
const shortestTurn = (angle) => Math.atan2(Math.sin(angle), Math.cos(angle));

function entryPoint(edge, { width, height, thickness }) {
  const along = between(0.08, 0.92);
  const entries = {
    top: { x: along * width, y: -thickness },
    right: { x: width + thickness, y: along * height },
    bottom: { x: along * width, y: height + thickness },
    left: { x: -thickness, y: along * height },
  };
  return entries[edge];
}

function headingInto({ x, y }, { width, height }) {
  const aimX = width * between(0.25, 0.75);
  const aimY = height * between(0.2, 0.8);
  return Math.atan2(aimY - y, aimX - x);
}

function nextStretch(maxCurvature, reach) {
  if (Math.random() < LOOP_CHANCE) {
    const curvature = maxCurvature * between(0.45, 0.85) * pick([-1, 1]);
    return {
      curvature,
      length: (TURN / Math.abs(curvature)) * between(0.5, 1),
    };
  }
  return {
    curvature: maxCurvature * between(-0.35, 0.35),
    length: reach * between(0.25, 0.8),
  };
}

export function createRandomRibbon({ width, height, thickness, avoidEdges }) {
  const edge = pick(EDGES.filter((name) => !avoidEdges.includes(name)));
  const reach = Math.min(width, height);
  const step = Math.max(2, reach / 120);
  const maxCurvature = 1 / Math.max(thickness * 1.3, reach * 0.16);
  const minLength = reach * between(1.2, 2);
  const wanderLength = (width + height) * between(0.7, 1.5);

  const entry = entryPoint(edge, { width, height, thickness });
  let { x, y } = entry;
  let heading = headingInto(entry, { width, height });
  let curvature = 0;
  let stretch = nextStretch(maxCurvature * 0.5, reach);
  let travelled = 0;

  const path = new Path2D();
  path.moveTo(x, y);

  const isOutside = () =>
    x < -thickness ||
    y < -thickness ||
    x > width + thickness ||
    y > height + thickness;

  const limit = wanderLength + (width + height) * 2;
  while (travelled < limit && !(travelled > minLength && isOutside())) {
    if (stretch.length <= 0) stretch = nextStretch(maxCurvature, reach);

    let target = travelled > wanderLength ? 0 : stretch.curvature;
    if (travelled > thickness * 2 && isOutside()) {
      const towardsCenter = Math.atan2(height / 2 - y, width / 2 - x);
      target = clamp(shortestTurn(towardsCenter - heading), 1) * maxCurvature;
    }

    curvature += (target - curvature) * 0.08;
    heading += curvature * step;
    x += Math.cos(heading) * step;
    y += Math.sin(heading) * step;
    travelled += step;
    stretch.length -= step;
    path.lineTo(x, y);
  }

  return { edge, path, length: travelled };
}
