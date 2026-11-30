import { readFile } from "node:fs/promises";
import { join } from "node:path";
import { DARK_TILE } from "@/lib/app-brand";

/**
 * Brand pieces shared by the generated image routes (Open Graph, Twitter, app
 * icons) so they cannot drift apart. Same "L" geometry as `src/app/icon.svg`;
 * the colors are the dark-theme grays from `styles/tokens.css`, written out
 * because satori (next/og) cannot read CSS variables.
 */
export const BRAND = {
  bg: "#111111", // gray-1
  tile: DARK_TILE,
  tileBorder: "#484848", // gray-7
  fg: "#eeeeee", // gray-12
  muted: "#b4b4b4", // gray-11
} as const;

export const SLOGAN = "The right way to LeetCode";

/**
 * The "L" on a `tile` (brand tile by default). `bleed` fills the whole square
 * (iOS and maskable icons crop their own corners); otherwise it is a rounded
 * tile as in `icon.svg`.
 */
export function Mark({
  size,
  bleed = false,
  tile = BRAND.tile,
}: {
  size: number;
  bleed?: boolean;
  tile?: string;
}) {
  return (
    // No <title>: satori draws it as visible text. Image output, so no a11y tree anyway.
    // biome-ignore lint/a11y/noSvgWithoutTitle: rendered to a PNG by satori
    <svg width={size} height={size} viewBox="0 0 32 32">
      {bleed ? (
        <rect width="32" height="32" fill={tile} />
      ) : (
        <>
          <rect x="1" y="1" width="30" height="30" rx="7" fill={tile} />
          <rect
            x="1.5"
            y="1.5"
            width="29"
            height="29"
            rx="6.5"
            fill="none"
            stroke={BRAND.tileBorder}
          />
        </>
      )}
      <path d="M11 8.5v14.5h11" stroke={BRAND.fg} strokeWidth="3.5" fill="none" />
    </svg>
  );
}

/** Geist Bold for the slogan; undefined (built-in font) if the file is not found. */
export async function loadBrandFont() {
  try {
    const data = await readFile(
      join(process.cwd(), "node_modules/geist/dist/fonts/geist-sans/Geist-Bold.ttf"),
    );
    return [{ name: "Geist", data, weight: 700 as const, style: "normal" as const }];
  } catch (error) {
    console.warn("brand font not found, falling back to the default font", error);
    return undefined;
  }
}
