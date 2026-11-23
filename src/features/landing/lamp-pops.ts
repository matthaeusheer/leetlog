import { LAMP_GRID } from "./lamp-grid";

/**
 * The hero lamp's moving parts beyond the light: the heatmap drifting left,
 * single "days" that pop up on it, and now and then a laser from a "Template"
 * or "Pattern" label just outside the grid to a day. Pure, in mark units (the
 * "L" is 20 wide) relative to the mark's centre, so it can be tested and
 * scales with the mark.
 */

/** The year's width in mark units (the grid's 53 weeks). */
export const BAND_UNITS = 46;
const STEP_PX = LAMP_GRID.cell + LAMP_GRID.gap;
const GRID_PX = LAMP_GRID.cols * STEP_PX - LAMP_GRID.gap;
/** One cell and one cell-plus-gap, in mark units. */
export const CELL = (LAMP_GRID.cell * BAND_UNITS) / GRID_PX;
export const STRIDE = (STEP_PX * BAND_UNITS) / GRID_PX;
/** The whole year plus its trailing gap: the drift repeats after this. */
export const PERIOD = LAMP_GRID.cols * STRIDE;
const GRID_HEIGHT = LAMP_GRID.rows * STRIDE - (LAMP_GRID.gap * BAND_UNITS) / GRID_PX;

/** Drift speed: about a week of the year per two seconds, leftwards. */
export const DRIFT_SPEED = STRIDE / 2;
/** How far the grid has drifted after `seconds` (negative: left), wrapped to one period. */
export function driftOffset(seconds: number) {
  return -((seconds * DRIFT_SPEED) % PERIOD);
}

export const MAX_POPS = 6;
export const POP_LIFE = { min: 2.4, max: 3.6 } as const;
const GROW = 0.28;
const FADE = 0.7;

/** The "L" as two rectangles (stem and bar), relative to the mark's centre, from its SVG path. */
export type Rect = { x0: number; y0: number; x1: number; y1: number };
export const MARK_RECTS: Rect[] = [
  { x0: -7.25, y0: -9, x1: -3.75, y1: 9 },
  { x0: -7.25, y0: 5.5, x1: 7.25, y1: 9 },
];

/** The hero's pitch lines sit to the right of the mark at the strip's height; arrows keep clear of them. */
const PITCH: Rect = { x0: 12.5, y0: -8, x1: 200, y1: 8 };

/** Where days may pop: right of the stem and above the bar, leaning a little rightwards. */
export const POP_X = { min: -2.5, max: 10 } as const;

/** Vertical centre of grid row `row`. */
export function rowY(row: number) {
  return -GRID_HEIGHT / 2 + row * STRIDE + CELL / 2;
}

export type Direction = "up" | "down";
export type Label = "Template" | "Pattern";
const LABELS: Record<Direction, Label> = { up: "Template", down: "Pattern" };

/** Label centres sit this far beyond the grid's top or bottom edge: just outside it. */
export const LABEL_REACH = 1.1;
/** A laser shorter than this (mark units, day edge to label centre) looks like a tick: pick the other side. */
const MIN_LASER = 2.2;
/** The whole arrow (label and laser) lives this long, less than the day's own life. */
export const ARROW_LIFE = 1.7;

/** Where a label's centre sits (mark units from the mark's centre) for a direction. */
export function labelY(direction: Direction) {
  const edge = GRID_HEIGHT / 2 + LABEL_REACH;
  return direction === "up" ? -edge : edge;
}

export type Arrow = { direction: Direction; label: Label; rect: Rect };

export type Pop = {
  /** The cell's x in the undrifted, unwrapped grid at the time it was born. */
  gridX: number;
  y: number;
  born: number;
  life: number;
  level: 3 | 4;
  arrow: Arrow | null;
};

/** The cell's current x: it drifts with the grid. */
export function popX(pop: Pop, seconds: number) {
  return pop.gridX - (seconds - pop.born) * DRIFT_SPEED;
}

const easeOutBack = (t: number) => 1 + 2.2 * (t - 1) ** 3 + 1.2 * (t - 1) ** 2;
const easeOut = (t: number) => 1 - (1 - t) ** 3;
const clamp01 = (t: number) => Math.max(0, Math.min(1, t));

/** Scale (0..~1.1, with a little overshoot) and opacity of a pop at `age` seconds. */
export function popLook(age: number, life: number) {
  if (age < 0 || age >= life) return { scale: 0, alpha: 0 };
  const scale = Math.max(0, easeOutBack(clamp01(age / GROW)));
  const alpha = 1 - clamp01((age - (life - FADE)) / FADE);
  return { scale, alpha };
}

/**
 * The label fades in, then the laser grows from it to the day (both ends of
 * the line fade out, so there is no head), then everything fades away
 * quickly. `label` is 0..1, the laser's `grow` is 0..1 of its length.
 */
export function arrowLook(age: number) {
  const grow = easeOut(clamp01((age - 0.15) / 0.4));
  const fade = age >= ARROW_LIFE ? 0 : 1 - clamp01((age - (ARROW_LIFE - 0.45)) / 0.45);
  return { grow, label: clamp01(age / 0.25) * fade, alpha: fade };
}

/** Opacity along a laser, 0..1 from label to day: nothing at either end, full in the middle. */
export function laserProfile(t: number) {
  return Math.sin(Math.PI * clamp01(t)) ** 1.5;
}

const overlaps = (a: Rect, b: Rect) => a.x0 < b.x1 && a.x1 > b.x0 && a.y0 < b.y1 && a.y1 > b.y0;
const inflate = (r: Rect, by: number): Rect => ({
  x0: r.x0 - by,
  y0: r.y0 - by,
  x1: r.x1 + by,
  y1: r.y1 + by,
});

/**
 * The box an arrow from a cell at (x, y) occupies: the laser plus its label
 * (`labelWidth`×`labelHeight` in mark units) just outside the grid.
 */
export function arrowRect(
  x: number,
  y: number,
  direction: Direction,
  labelWidth: number,
  labelHeight: number,
): Rect {
  const wide = labelWidth / 2;
  const tall = labelHeight / 2;
  const ly = labelY(direction);
  return direction === "up"
    ? { x0: x - wide, x1: x + wide, y0: ly - tall, y1: y }
    : { x0: x - wide, x1: x + wide, y0: y, y1: ly + tall };
}

export type Space = {
  /** Half extents of the canvas, in mark units. */
  halfWidth: number;
  halfHeight: number;
  labelWidth: (label: Label) => number;
  labelHeight: number;
};

/**
 * Pick a direction whose arrow and label clear the "L", the canvas edge and
 * every other arrow on screen, or null. `order` is the preference (shuffled by
 * the caller).
 */
export function planArrow(
  x: number,
  y: number,
  order: Direction[],
  others: Rect[],
  space: Space,
): Arrow | null {
  const margin = 0.6;
  for (const direction of order) {
    const label = LABELS[direction];
    if (Math.abs(labelY(direction) - y) < MIN_LASER) continue;
    const rect = arrowRect(x, y, direction, space.labelWidth(label), space.labelHeight);
    const inside =
      rect.x0 > -space.halfWidth &&
      rect.x1 < space.halfWidth &&
      rect.y0 > -space.halfHeight &&
      rect.y1 < space.halfHeight;
    if (!inside) continue;
    const box = inflate(rect, margin);
    if ([...MARK_RECTS, PITCH].some((fixed) => overlaps(box, fixed))) continue;
    if (others.some((other) => overlaps(box, inflate(other, margin)))) continue;
    return { direction, label, rect };
  }
  return null;
}

/**
 * A new day at a random spot of the pop region, snapped to a cell of the
 * drifting grid. `random` returns values in [0, 1).
 */
export function spawnPop(seconds: number, random: () => number): Pop {
  const row = Math.floor(random() * LAMP_GRID.rows);
  // Mostly the left part of the region: just right of the stem.
  const x = POP_X.min + (POP_X.max - POP_X.min) * random() ** 1.6;
  const cell = Math.round((x - driftOffset(seconds)) / STRIDE);
  return {
    gridX: cell * STRIDE + driftOffset(seconds),
    y: rowY(row),
    born: seconds,
    life: POP_LIFE.min + (POP_LIFE.max - POP_LIFE.min) * random(),
    level: random() < 0.5 ? 4 : 3,
    arrow: null,
  };
}

/** Chance that a new day shoots an arrow, when no other label is on screen. */
export const ARROW_CHANCE = 0.65;

/**
 * Now and then a new day shoots an arrow to a label: one label on screen at a
 * time, counted only while it is visible. `random` returns values in [0, 1).
 */
export function pickArrow(
  pop: Pop,
  pops: Pop[],
  seconds: number,
  space: Space,
  random: () => number,
): Arrow | null {
  const busy = pops.some((other) => other.arrow && seconds - other.born < ARROW_LIFE);
  if (busy || random() >= ARROW_CHANCE) return null;
  const order: Direction[] = random() < 0.5 ? ["up", "down"] : ["down", "up"];
  return planArrow(popX(pop, seconds), pop.y, order, [], space);
}
