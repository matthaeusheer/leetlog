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

/** Drift amplitude (a slow sweep plus a quicker sway), as a fraction of the hero. */
const DRIFT_X = 0.11;
const SWAY_X = 0.03;
const DRIFT_Y = 0.05;
const SWAY_Y = 0.02;
/** The light breathes between this share of its brightness and full. */
const BREATH = 0.75;

/** How far the lamp may lean from centre, as a fraction of the hero. */
const CLAMP_X = 0.15;
const CLAMP_Y = 0.08;

const clamp = (value: number, limit: number) => Math.max(-limit, Math.min(limit, value));

/** Intensity once the hero is scrolled past. */
const DIM = 0.35;

/** Glow with no pointer, and its range from a far pointer to one on the mark. */
const GLOW_IDLE = 0.7;
const GLOW_FAR = 0.5;
/** How quickly the glow falls off with the pointer's distance from the mark. */
const GLOW_REACH = 0.12;

/** 1 with the pointer on the mark (the hero's centre), falling toward 0 away from it. */
function nearness(pointer: { x: number; y: number }) {
  const distanceSquared = (pointer.x - 0.5) ** 2 + (pointer.y - 0.5) ** 2;
  return Math.exp(-distanceSquared / (2 * GLOW_REACH ** 2));
}

export function lampTarget({ pointer, time, scroll, reducedMotion }: LampInput): Lamp {
  if (reducedMotion) return { x: 0.5, y: 0.5, intensity: 1 };
  // Incommensurate sines: smooth, alive and never visibly repeating. They keep
  // going while the pointer rests, so the light never freezes.
  const driftX =
    DRIFT_X * Math.sin(time * 0.42) * Math.cos(time * 0.17) + SWAY_X * Math.sin(time * 1.1);
  const driftY = DRIFT_Y * Math.sin(time * 0.33 + 1) + SWAY_Y * Math.sin(time * 0.9 + 2);
  const breath = BREATH + (1 - BREATH) * (0.5 + 0.5 * Math.sin(time * 0.8 - Math.PI / 2));
  // The pointer pulls the lamp a fraction of the way toward it.
  const leanX = pointer ? (pointer.x - 0.5) * 0.3 : 0;
  const leanY = pointer ? (pointer.y - 0.5) * 0.14 : 0;
  // The light flares as the pointer nears the mark and fades as it leaves.
  const glow = pointer ? GLOW_FAR + (1 - GLOW_FAR) * nearness(pointer) : GLOW_IDLE;
  // Scrolling away eases it home: 1 at the top of the page, 0 once past.
  const p = Math.max(0, Math.min(1, scroll));
  const presence = 1 - p * p * (3 - 2 * p);
  return {
    x: 0.5 + clamp(driftX + leanX, CLAMP_X) * presence,
    y: 0.5 + clamp(driftY + leanY, CLAMP_Y) * presence,
    intensity: glow * breath * (DIM + (1 - DIM) * presence),
  };
}
