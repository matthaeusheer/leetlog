/**
 * The lamp's light, shared by the landing hero's lamp (`features/landing/lamp-*`) and the
 * Spotlight (`components/ui/spotlight.tsx`): the patches of light drifting around a shape, and the
 * breath of the whole. Pure; time is on the lamp's clock
 * (`lampClock`).
 */

/**
 * The lamp's pace: its clock (the breath, shimmer, drift and pops all run on
 * it) goes this much faster than the wall clock.
 */
const TEMPO = 1.5;
/** The landing hero's lamp runs twice the Spotlight's pace: livelier to watch. */
export const HERO_TEMPO = TEMPO * 2;

/** Seconds on the lamp's clock after `elapsedMs` real milliseconds. */
export function lampClock(elapsedMs: number, tempo = TEMPO) {
  return (elapsedMs / 1000) * tempo;
}

/** How strongly patches of light swell and fade around the mark (± share). */
const SHIMMER = 0.5;

/**
 * A slow, irregular field around 1 (1 ± SHIMMER): a few soft waves of
 * different sizes, directions and speeds, so patches along the mark light up
 * and fade while drifting around it, without an obvious rhythm. Averages 1,
 * so the overall brightness stays the same. Points are in mark units.
 */
export function shimmer(px: number, py: number, time: number) {
  // Wavelengths of about 7–12 units, shorter than the L (about 18), so its
  // parts light up separately.
  const a = Math.sin(px * 0.62 + py * 0.21 + time * 0.83);
  const b = Math.sin(px * -0.31 + py * 0.55 - time * 0.61 + 1.7);
  const c = Math.sin((px + py) * 0.42 + time * 0.47 + 4.1);
  const d = Math.sin(Math.hypot(px, py) * 0.85 - time * 1.05 + 0.6);
  return 1 + SHIMMER * (0.32 * a + 0.26 * b + 0.22 * c + 0.2 * d);
}

/** The light as a whole breathes between this share of its brightness and full. */
const BREATH = 0.8;

/**
 * The light's breath as a whole, BREATH..1, on two incommensurate sines, so the rhythm never
 * quite repeats. Starts at its low point; multiplies the brightness.
 */
export function breath(time: number) {
  const wave = 0.6 * Math.sin(time * 0.8 - Math.PI / 2) + 0.4 * Math.sin(time * 1.37 + 1);
  return BREATH + (1 - BREATH) * (0.5 + 0.5 * wave);
}
