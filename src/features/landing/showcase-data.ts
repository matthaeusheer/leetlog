/**
 * The landing page's "See it in action" carousel: what it shows, how fast it
 * turns, and the quote under it. Every view is a screenshot of a signed-in test user (not the Demo, which shows its banner),
 * captured by `scripts/capture-showcase.mjs` (a signed-in persona, dark theme, 1440x1180 at 1.5x).
 */

export type ShowcaseView = {
  id: string;
  /** The dot's accessible name and the tab label. */
  label: string;
  src: string;
  alt: string;
  width: number;
  height: number;
};

export const SHOWCASE_VIEWS: readonly ShowcaseView[] = [
  {
    id: "dashboard",
    label: "Dashboard",
    src: "/landing/showcase-dashboard.webp",
    alt: "The LeetLog dashboard: solved problems by difficulty, a month-by-month activity heatmap, progress per topic, recent attempts and the median solve time per difficulty",
    width: 2160,
    height: 1770,
  },
  {
    id: "graph",
    label: "Graph",
    src: "/landing/showcase-graph.webp",
    alt: "The LeetLog graph: topics, patterns, templates and problems connected around a ring of topics",
    width: 2160,
    height: 1770,
  },
];

/** How long a view stays before the carousel turns to the next one. */
export const SHOWCASE_INTERVAL_MS = 6000;

/**
 * PLACEHOLDER quote and attribution. Swap this one object to change what the
 * landing shows, e.g. for a quote from the NeetCode creator once agreed.
 */
export const SHOWCASE_QUOTE = {
  text: "Nailing LeetCode is about Patterns, Templates and applying them. Don't be a headless chicken.",
  author: "LeetLog Creator",
} as const;

/** The index after `index`, wrapping around. */
export function nextIndex(index: number, count: number): number {
  return count <= 0 ? 0 : (index + 1) % count;
}

/** The index a left/right/Home/End key moves to, or null for any other key. */
export function keyIndex(key: string, index: number, count: number): number | null {
  switch (key) {
    case "ArrowRight":
    case "ArrowDown":
      return (index + 1) % count;
    case "ArrowLeft":
    case "ArrowUp":
      return (index - 1 + count) % count;
    case "Home":
      return 0;
    case "End":
      return count - 1;
    default:
      return null;
  }
}
