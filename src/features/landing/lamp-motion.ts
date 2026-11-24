/**
 * Where the hero's heatmap lamp should be, as one pure function of what the
 * visitor is doing. Coordinates are normalised to the hero (0..1, 0.5 = centre).
 */
export type LampInput = {
  /** Pointer over the hero, normalised 0..1; null when there is none (touch, idle, outside). */
  pointer: { x: number; y: number } | null;
  /** Seconds on the lamp's clock (`lampClock`) since it started. */
  time: number;
  /** 0 with the hero at the top of the viewport, 1 once it's scrolled past. */
  scroll: number;
  reducedMotion: boolean;
};

export type Lamp = { x: number; y: number; intensity: number };

/**
 * The lamp's pace: its clock (the breath, shimmer, drift and pops all run on
 * it) goes this much faster than the wall clock.
 */
export const TEMPO = 1.5;

/** Seconds on the lamp's clock after `elapsedMs` real milliseconds. */
export function lampClock(elapsedMs: number) {
  return (elapsedMs / 1000) * TEMPO;
}

/**
 * The light as a whole breathes between this share of its brightness and
 * full, on an irregular rhythm; the local shimmer around the mark is in
 * lamp-light.ts.
 */
const BREATH = 0.8;

/** How far the pointer may lean the lamp from centre, as a fraction of the hero. */
const CLAMP_X = 0.15;
const CLAMP_Y = 0.08;

const clamp = (value: number, limit: number) => Math.max(-limit, Math.min(limit, value));

/** Intensity once the hero is scrolled past. */
const DIM = 0.35;

/** Glow with no pointer (the default), rising to full with the pointer on the mark. */
const GLOW_IDLE = 0.7;
/**
 * How far from the mark (as a share of the hero) the pointer still matters:
 * the flare falls off quickly, the lean more slowly. Beyond about twice the
 * lean's reach the light is back to its default, as if there were no pointer.
 */
const GLOW_REACH = 0.12;
const LEAN_REACH = 0.22;

/** 1 with the pointer on the mark (the hero's centre), falling smoothly to 0 away from it. */
function nearness(pointer: { x: number; y: number }, reach: number) {
  const distanceSquared = (pointer.x - 0.5) ** 2 + (pointer.y - 0.5) ** 2;
  return Math.exp(-distanceSquared / (2 * reach ** 2));
}

export function lampTarget({ pointer, time, scroll, reducedMotion }: LampInput): Lamp {
  if (reducedMotion) return { x: 0.5, y: 0.5, intensity: 1 };
  // Only the pointer moves the light; on its own it breathes, on two
  // incommensurate sines so the rhythm never quite repeats.
  const wave = 0.6 * Math.sin(time * 0.8 - Math.PI / 2) + 0.4 * Math.sin(time * 1.37 + 1);
  const breath = BREATH + (1 - BREATH) * (0.5 + 0.5 * wave);
  // Near the mark the light leans toward the pointer's side; the pull fades
  // with distance, so a far pointer leaves the light at rest.
  const engaged = pointer ? nearness(pointer, LEAN_REACH) : 0;
  const leanX = pointer ? clamp((pointer.x - 0.5) * 0.9, CLAMP_X) * engaged : 0;
  const leanY = pointer ? clamp((pointer.y - 0.5) * 0.4, CLAMP_Y) * engaged : 0;
  // It flares as the pointer nears the mark and settles back as it leaves.
  const glow = GLOW_IDLE + (1 - GLOW_IDLE) * (pointer ? nearness(pointer, GLOW_REACH) : 0);
  // Scrolling away eases it home: 1 at the top of the page, 0 once past.
  const p = Math.max(0, Math.min(1, scroll));
  const presence = 1 - p * p * (3 - 2 * p);
  return {
    x: 0.5 + leanX * presence,
    y: 0.5 + leanY * presence,
    intensity: glow * breath * (DIM + (1 - DIM) * presence),
  };
}
