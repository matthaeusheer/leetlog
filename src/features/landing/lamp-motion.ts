/**
 * Where the hero's heatmap lamp should be, as one pure function of what the
 * visitor is doing. Coordinates are normalised to the hero (0..1, 0.5 = centre).
 */
export type LampInput = {
  /** Pointer over the hero, normalised 0..1; null when there is none (touch, idle, outside). */
  pointer: { x: number; y: number } | null;
  /** Seconds since the lamp started. */
  time: number;
  /** 0 with the hero at the top of the viewport, 1 once it's scrolled past. */
  scroll: number;
  reducedMotion: boolean;
};

export type Lamp = { x: number; y: number; intensity: number };

/** Idle drift amplitude, as a fraction of the hero. */
const DRIFT_X = 0.04;
const DRIFT_Y = 0.025;

/** How far the lamp may lean from centre, as a fraction of the hero. */
const CLAMP_X = 0.15;
const CLAMP_Y = 0.08;

const clamp = (value: number, limit: number) => Math.max(-limit, Math.min(limit, value));

/** Intensity once the hero is scrolled past. */
const DIM = 0.35;

export function lampTarget({ pointer, time, scroll, reducedMotion }: LampInput): Lamp {
  if (reducedMotion) return { x: 0.5, y: 0.5, intensity: 1 };
  // Two incommensurate sines: smooth, slow and never visibly repeating.
  const driftX = DRIFT_X * Math.sin(time * 0.31) * Math.cos(time * 0.17);
  const driftY = DRIFT_Y * Math.sin(time * 0.23 + 1);
  // The pointer pulls the lamp a fraction of the way toward it.
  const leanX = pointer ? (pointer.x - 0.5) * 0.3 : 0;
  const leanY = pointer ? (pointer.y - 0.5) * 0.14 : 0;
  // Scrolling away eases it home: 1 at the top of the page, 0 once past.
  const p = Math.max(0, Math.min(1, scroll));
  const presence = 1 - p * p * (3 - 2 * p);
  return {
    x: 0.5 + clamp(driftX + leanX, CLAMP_X) * presence,
    y: 0.5 + clamp(driftY + leanY, CLAMP_Y) * presence,
    intensity: DIM + (1 - DIM) * presence,
  };
}
