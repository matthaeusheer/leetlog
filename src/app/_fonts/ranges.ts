/**
 * Which characters each Geist face serves (CSS `unicode-range` syntax). One source for
 * `pnpm fonts:subset` and the `@font-face` rules in `fonts.ts` (kept equal by `fonts.test.ts`).
 */

/**
 * The preloaded subset: Google Fonts' Latin range plus arrows, math operators and misc
 * technical (U+2190-23FF: → ↵ √ ≥ the UI uses). Every non-ASCII character in the UI source
 * must be in here (`fonts.test.ts`).
 */
export const LATIN_RANGE =
  "U+0000-00FF, U+0131, U+0152-0153, U+02BB-02BC, U+02C6, U+02DA, U+02DC, U+0304, U+0308, U+0329, U+2000-206F, U+20AC, U+2122, U+2190-23FF, U+FEFF, U+FFFD";

/**
 * The full faces: only the blocks where Geist has glyphs outside the subset (Latin Extended,
 * a few Greek letters, Cyrillic, Vietnamese, sub/superscripts, letterlike, box drawing,
 * shapes). Emoji, CJK and the rest never fetch a full face that lacks them anyway.
 */
export const FULL_RANGE =
  "U+0100-036F, U+039B, U+03A9, U+03BB-03BC, U+03C0, U+0400-04FF, U+0E3F, U+1E00-1EFF, U+2070-218F, U+2400-25FF, U+2639-263A, U+2776-277E, U+3003, U+301C, U+A78B-A78C, U+F8FF, U+FB01-FB02";

/** `[first, last]` code point pairs of a `unicode-range` value. */
export function parseRange(range: string): [number, number][] {
  return range.split(",").map((part) => {
    const match = /^U\+([0-9A-F]{1,6})(?:-([0-9A-F]{1,6}))?$/i.exec(part.trim());
    if (!match) throw new Error(`not a unicode-range part: ${part}`);
    const first = Number.parseInt(match[1], 16);
    return [first, match[2] ? Number.parseInt(match[2], 16) : first];
  });
}

export const inRange = (pairs: [number, number][], codePoint: number) =>
  pairs.some(([first, last]) => first <= codePoint && codePoint <= last);
