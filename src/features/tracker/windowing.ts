/**
 * Row windowing for the Tracker table. Every attempt row is a fixed 32 px high
 * and a Problem's block is `attempts * 32` px, so which blocks are on screen is
 * pure arithmetic on the scroll offset: no measuring, and the server can render
 * the first screenful without knowing the viewport.
 */

/** `h-8` on every row, and on the header. */
export const ROW_HEIGHT = 32;
export const HEADER_HEIGHT = 32;
/** Pixels of rows rendered beyond the visible edge on each side. */
export const OVERSCAN = 480;
/** Viewport height assumed before the browser has measured one (server render, first paint). */
export const ASSUMED_VIEWPORT = 900;

/** `tops[i]` = pixel offset of block `i` from the first row; `tops[n]` = total height. */
export function blockTops(rowCounts: readonly number[]): number[] {
  const tops = new Array<number>(rowCounts.length + 1);
  tops[0] = 0;
  for (let i = 0; i < rowCounts.length; i++) tops[i + 1] = tops[i] + rowCounts[i] * ROW_HEIGHT;
  return tops;
}

/** Index of the last block whose top is at or above `offset` (binary search). */
function blockAt(tops: readonly number[], offset: number): number {
  let low = 0;
  let high = tops.length - 2;
  while (low < high) {
    const mid = (low + high + 1) >> 1;
    if (tops[mid] <= offset) low = mid;
    else high = mid - 1;
  }
  return Math.max(0, low);
}

/** Half-open range `[start, end)` of blocks to render for a scroll position. */
export function visibleRange(
  tops: readonly number[],
  scrollTop: number,
  viewport: number,
): { start: number; end: number } {
  const count = tops.length - 1;
  if (count <= 0) return { start: 0, end: 0 };
  const from = Math.max(0, scrollTop - HEADER_HEIGHT - OVERSCAN);
  const to = scrollTop - HEADER_HEIGHT + viewport + OVERSCAN;
  const start = blockAt(tops, from);
  const end = Math.min(count, blockAt(tops, to) + 1);
  return { start, end: Math.max(end, start + 1) };
}

/**
 * The window plus one block that must stay rendered wherever it is (the row being logged: taking
 * it out would lose the focus and a value being typed). `before` / `after` is the pinned block when
 * it is outside the window, the rest are the heights of the spacers around everything.
 */
export function withPinned(
  tops: readonly number[],
  { start, end }: { start: number; end: number },
  pinned: number | null,
) {
  const before = pinned !== null && pinned < start ? pinned : null;
  const after = pinned !== null && pinned >= end ? pinned : null;
  const at = (index: number) => tops[index] ?? 0;
  return {
    top: at(before ?? start),
    before,
    gapBefore: before === null ? 0 : at(start) - at(before + 1),
    gapAfter: after === null ? 0 : at(after) - at(end),
    after,
    bottom: at(tops.length - 1) - (after === null ? at(end) : at(after + 1)),
  };
}

/** Pixel offset of an attempt's row in the table, header included, or null when it is not listed. */
export function attemptTop(
  groups: readonly { attempts: readonly { id: string }[] }[],
  attemptId: string,
): number | null {
  let top = HEADER_HEIGHT;
  for (const group of groups) {
    const index = group.attempts.findIndex((attempt) => attempt.id === attemptId);
    if (index >= 0) return top + index * ROW_HEIGHT;
    top += group.attempts.length * ROW_HEIGHT;
  }
  return null;
}
