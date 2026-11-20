/**
 * Fixed chip palette. Entities store a hue *key*, never a raw color, so every
 * chip works in light and dark mode. Class strings are spelled out in full so
 * Tailwind can see them.
 */
export const HUES = [
  "red",
  "orange",
  "amber",
  "lime",
  "green",
  "teal",
  "cyan",
  "blue",
  "indigo",
  "violet",
  "pink",
  "gray",
] as const;

export type Hue = (typeof HUES)[number];

export const hueClass: Record<Hue, string> = {
  red: "bg-red-bg text-red-fg",
  orange: "bg-orange-bg text-orange-fg",
  amber: "bg-amber-bg text-amber-fg",
  lime: "bg-lime-bg text-lime-fg",
  green: "bg-green-bg text-green-fg",
  teal: "bg-teal-bg text-teal-fg",
  cyan: "bg-cyan-bg text-cyan-fg",
  blue: "bg-blue-bg text-blue-fg",
  indigo: "bg-indigo-bg text-indigo-fg",
  violet: "bg-violet-bg text-violet-fg",
  pink: "bg-pink-bg text-pink-fg",
  gray: "bg-gray-bg text-gray-fg",
};

export const hueSolidClass: Record<Hue, string> = {
  red: "bg-red-solid",
  orange: "bg-orange-solid",
  amber: "bg-amber-solid",
  lime: "bg-lime-solid",
  green: "bg-green-solid",
  teal: "bg-teal-solid",
  cyan: "bg-cyan-solid",
  blue: "bg-blue-solid",
  indigo: "bg-indigo-solid",
  violet: "bg-violet-solid",
  pink: "bg-pink-solid",
  gray: "bg-gray-solid",
};

/** CSS variable for a hue's solid color, for SVG/canvas drawing. */
export function hueVar(hue: Hue, part: "bg" | "fg" | "solid" = "solid") {
  return `var(--${hue}-${part})`;
}

export function isHue(value: unknown): value is Hue {
  return typeof value === "string" && (HUES as readonly string[]).includes(value);
}

export function toHue(value: unknown): Hue {
  return isHue(value) ? value : "gray";
}
