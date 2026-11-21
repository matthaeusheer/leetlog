/**
 * The hero lamp's light, as a field over the lamp's box: how much light each
 * point of the "wall" behind the "L" receives. Modelled on a halo-lit sign:
 * the L's back edge is the emitter, so the light hugs its outline (a tight
 * rim and a wider halo) on top of a broad, soft wash from a lamp behind it.
 *
 * Distances are in mark units: the mark's SVG viewBox is 20 units wide, so a
 * unit is the rendered mark size / 20. Points are relative to the mark's
 * centre (the box's centre).
 */

type Rect = { x0: number; x1: number; y0: number; y1: number };

/** The "L" (path M11 8.5v14.5h11, stroke 3.5, square caps), centred on (16.5, 15.75). */
const L_RECTS: Rect[] = [
  { x0: -7.25, x1: -3.75, y0: -9, y1: 9 },
  { x0: -7.25, x1: 7.25, y0: 5.5, y1: 9 },
];

/** Signed distance to an axis-aligned rectangle (negative inside). */
function rectDistance(px: number, py: number, { x0, x1, y0, y1 }: Rect) {
  const qx = Math.abs(px - (x0 + x1) / 2) - (x1 - x0) / 2;
  const qy = Math.abs(py - (y0 + y1) / 2) - (y1 - y0) / 2;
  const outside = Math.hypot(Math.max(qx, 0), Math.max(qy, 0));
  return outside + Math.min(Math.max(qx, qy), 0);
}

/** Distance from a point to the L's outline, 0 on or inside it. */
export function distanceToMark(px: number, py: number) {
  // Runs for every field sample each frame: no allocation.
  let distance = Number.POSITIVE_INFINITY;
  for (const rect of L_RECTS) distance = Math.min(distance, rectDistance(px, py, rect));
  return Math.max(0, distance);
}

/** Falloffs in mark units. */
const RIM = 0.55;
const HALO = 3.2;
const WASH = 8;
const CELL_WASH = 6.5;
/** How far the emitter and the wash shift for a full lean (lamp offset 0.5). */
const EMITTER_TRAVEL = 10;
const WASH_TRAVEL = 30;

export type LightSample = {
  /** White light on the wall, 0..1. */
  glow: number;
  /** How lit a heatmap cell at this point is, 0..1. */
  cells: number;
};

/**
 * Light at (px, py) for a lamp leaned by (dx, dy) (the lamp's offset from
 * centre, -0.5..0.5) at the given intensity (0..1).
 */
export function lightAt(
  px: number,
  py: number,
  dx: number,
  dy: number,
  intensity: number,
): LightSample {
  // The emitter shifts a little with the lean, so light spills out on that side.
  const d = distanceToMark(px - dx * EMITTER_TRAVEL, py - dy * EMITTER_TRAVEL);
  const rim = Math.exp(-d / RIM);
  const halo = Math.exp(-d / HALO);
  // The wash sits a little above the mark's centre, like a lamp mounted behind it.
  const wx = px - dx * WASH_TRAVEL;
  const wy = py + 2 - dy * WASH_TRAVEL;
  const r2 = wx * wx + wy * wy * 1.6;
  const wash = Math.exp(-r2 / (2 * WASH ** 2));
  const cellWash = Math.exp(-r2 / (2 * CELL_WASH ** 2));
  return {
    glow: Math.min(1, intensity * (0.95 * rim + 0.42 * halo + 0.2 * wash)),
    cells: Math.min(1, (0.35 + 0.65 * intensity) * (0.3 * halo + 0.95 * cellWash)),
  };
}
