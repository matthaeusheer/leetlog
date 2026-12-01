/** The most digits a LeetCode number gutter makes room for (LeetCode is in the 3000s). */
const MAX_DIGITS = 4;

export type GutterDigits = 0 | 1 | 2 | 3 | 4;

/**
 * How many digits the LeetCode number gutter in front of a name needs: as many as the widest
 * number in view, 0 (no gutter) when nothing in view has one.
 */
export function gutterDigits(numbers: Iterable<number | null | undefined>): GutterDigits {
  let widest = 0;
  for (const number of numbers) {
    if (number) widest = Math.max(widest, String(number).length);
  }
  return Math.min(widest, MAX_DIGITS) as GutterDigits;
}
