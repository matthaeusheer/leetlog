/** The in-page Log panel's card: how tall its frame is (`page/page-panel.ts`, `panel/page-height.ts`). */

/** The card's gap to the page's top and right edges (and its bottom, at most). */
export const CARD_MARGIN = 12;

/** The card's frame: as tall as its content, at most the viewport minus the margins. */
export function cardHeight(content: number, viewport: number): number {
  return Math.max(0, Math.min(Math.ceil(content), viewport - 2 * CARD_MARGIN));
}

type Scroller = { scrollHeight: number; clientHeight: number };

/**
 * The panel's height with nothing scrolled away: its laid-out height plus what each scrolling
 * region hides. Read inside a frame that may be shorter than the content.
 */
export function naturalHeight(laidOut: number, scrollers: Scroller[]): number {
  return scrollers.reduce(
    (sum, { scrollHeight, clientHeight }) => sum + Math.max(0, scrollHeight - clientHeight),
    laidOut,
  );
}
