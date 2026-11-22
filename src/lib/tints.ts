/**
 * Color for data (topics, difficulty, status) is a single OKLCH hue angle.
 * Lightness and chroma are fixed per mode in tokens.css (`--tint-*`), so
 * every tint has the same visual weight and contrast in light and dark mode.
 * `null` is the neutral (gray) tint.
 *
 * Topics are placed on the wheel by family, so related topics read as
 * related: array-scanning techniques are warm, trees green, graphs blue,
 * dynamic programming indigo/violet. The per-topic angles are seeded in
 * supabase/migrations (seed_topics_for_user) and listed in docs/design.md.
 */
export type Tint = number | null;

/** Named hues for fixed meanings. */
export const TINT = {
  red: 25,
  orange: 50,
  amber: 80,
  green: 150,
  teal: 185,
  blue: 245,
  violet: 300,
} as const;

export function toTint(value: unknown): Tint {
  return typeof value === "number" && Number.isFinite(value) ? ((value % 360) + 360) % 360 : null;
}

/** Inline style that sets the tint for the `tint-*` utilities in tokens.css. */
export function tintStyle(tint: Tint): React.CSSProperties {
  return (
    tint === null ? { "--h": 0, "--k": 0 } : { "--h": tint, "--k": 1 }
  ) as React.CSSProperties;
}

type Part = "bg" | "fg" | "solid" | "track" | "line";

/** A CSS color string for SVG/canvas (resolves against the current mode). */
export function tintColor(tint: Tint, part: Part = "solid"): string {
  const hue = tint ?? 0;
  const k = tint === null ? 0 : 1;
  return `oklch(var(--tint-${part}-l) calc(var(--tint-${part}-c) * ${k}) ${hue})`;
}
