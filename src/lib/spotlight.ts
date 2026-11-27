/**
 * The Get-started banner and the Spotlight (GLOSSARY.md): when they show, where the Spotlight
 * points next, and what one frame of it looks like. Pure; `components/ui/spotlight.tsx` draws it.
 */

type FirstRun = { problemCount: number; demo: boolean };

/** While the user has no saved Problem, never in the Demo. */
export function showGetStartedBanner({ problemCount, demo }: FirstRun) {
  return problemCount === 0 && !demo;
}

/**
 * Log attempt is spotlit on every Tracker visit while no Problem is saved. `problemCount` counts
 * saved Problems only, so a Problem still being logged does not end it.
 */
export const spotlightsLogAttempt: (firstRun: FirstRun) => boolean = showGetStartedBanner;

/** The pages a Get-started banner action points at. */
export type SpotlightTarget = "/tracker" | "/templates" | "/patterns";

export type SpotlightState = {
  pathname: string;
  /** The nav item spotlit after a banner action, until the next navigation. */
  nav: SpotlightTarget | null;
  /** The page reached through that nav item: its create button is spotlit once. */
  arrival: SpotlightTarget | null;
  /** Changes with every banner action, so the Spotlight runs again. */
  run: number;
};

export type SpotlightEvent =
  | { type: "banner"; target: SpotlightTarget }
  | { type: "pathname"; pathname: string }
  /** The spotlit create button was used. */
  | { type: "used" };

export function initialSpotlight(pathname: string): SpotlightState {
  return { pathname, nav: null, arrival: null, run: 0 };
}

export function spotlightReducer(state: SpotlightState, event: SpotlightEvent): SpotlightState {
  switch (event.type) {
    case "banner":
      return { ...state, nav: event.target, arrival: null, run: state.run + 1 };
    case "pathname":
      if (event.pathname === state.pathname) return state;
      return {
        ...state,
        pathname: event.pathname,
        nav: null,
        arrival: state.nav === event.pathname ? state.nav : null,
      };
    case "used":
      return state.arrival ? { ...state, arrival: null } : state;
  }
}

/** ~3 laps over ~4.5 s, eased as a whole; the page dims for the first two seconds. */
const LAPS = 3;
const RUN_MS = 4500;
const FADE_IN_MS = 250;
const FADE_OUT_FROM_MS = 4200;
const DONE_MS = 4900;
const DIM = 0.4;
const DIM_IN_MS = 400;
const DIM_OUT_FROM_MS = 1400;
const DIM_DONE_MS = 2000;
/** Share of the run that is linear: the light never stands still, even at the ends. */
const LINEAR = 0.4;
const PEAK_SPEED = LINEAR + ((1 - LINEAR) * Math.PI) / 2;

const clamp01 = (value: number) => Math.min(1, Math.max(0, value));
/** 0 → 1 with no jolt at either end. */
const smooth = (value: number) => {
  const t = clamp01(value);
  return t * t * (3 - 2 * t);
};

export type SpotlightFrame = {
  /** Laps travelled so far (0…3). */
  laps: number;
  /** The light's opacity. */
  opacity: number;
  /** The dim layer's opacity over the rest of the page. */
  dim: number;
  /** The comet's tail as a share of the ring: longer while the light is fast. */
  tail: number;
  done: boolean;
};

export function spotlightFrame(ms: number): SpotlightFrame {
  const t = clamp01(ms / RUN_MS);
  const laps = LAPS * (LINEAR * t + ((1 - LINEAR) * (1 - Math.cos(Math.PI * t))) / 2);
  const speed = (LINEAR + (((1 - LINEAR) * Math.PI) / 2) * Math.sin(Math.PI * t)) / PEAK_SPEED;
  const opacity =
    clamp01(ms / FADE_IN_MS) *
    (1 - clamp01((ms - FADE_OUT_FROM_MS) / (DONE_MS - FADE_OUT_FROM_MS)));
  const dim =
    DIM *
    smooth(ms / DIM_IN_MS) *
    (1 - smooth((ms - DIM_OUT_FROM_MS) / (DIM_DONE_MS - DIM_OUT_FROM_MS)));
  return { laps, opacity, dim, tail: 0.12 + 0.18 * speed, done: ms >= DONE_MS };
}

type Rect = { left: number; top: number; width: number; height: number };

/**
 * The ring a `gap` outside a control with corner `radius` (a negative `gap`: inside it), as a
 * closed SVG path starting at the top-left end of the top edge and going clockwise, its length
 * and its box.
 */
export function roundedRect(rect: Rect, radius: number, gap: number) {
  const x = rect.left - gap;
  const y = rect.top - gap;
  const width = rect.width + 2 * gap;
  const height = rect.height + 2 * gap;
  const r = Math.max(Math.min(Math.max(radius, 0) + gap, width / 2, height / 2), 0);
  const right = x + width;
  const bottom = y + height;
  const arc = (toX: number, toY: number) => `A${r} ${r} 0 0 1 ${toX} ${toY}`;
  const d = [
    `M${x + r} ${y}`,
    `H${right - r}`,
    arc(right, y + r),
    `V${bottom - r}`,
    arc(right - r, bottom),
    `H${x + r}`,
    arc(x, bottom - r),
    `V${y + r}`,
    arc(x + r, y),
    "Z",
  ].join("");
  const length = 2 * (width - 2 * r) + 2 * (height - 2 * r) + 2 * Math.PI * r;
  return { d, length, box: { x, y, width, height, radius: r } };
}

export type Ring = ReturnType<typeof roundedRect>;

/**
 * The point `distance` along a ring from its start, clockwise; wraps round in both directions,
 * so a light's tail can reach behind the start. Arc-length exact, so the light keeps its speed
 * round the corners.
 */
export function ringPoint({ box, length }: Ring, distance: number) {
  const { x, y, width, height, radius: r } = box;
  const right = x + width;
  const bottom = y + height;
  const across = width - 2 * r;
  const down = height - 2 * r;
  const corner = (Math.PI * r) / 2;
  let s = ((distance % length) + length) % length;
  const arc = (cx: number, cy: number, from: number) => {
    const angle = from + s / (r || 1);
    return { x: cx + r * Math.cos(angle), y: cy + r * Math.sin(angle) };
  };
  if (s <= across) return { x: x + r + s, y };
  s -= across;
  if (s <= corner) return arc(right - r, y + r, -Math.PI / 2);
  s -= corner;
  if (s <= down) return { x: right, y: y + r + s };
  s -= down;
  if (s <= corner) return arc(right - r, bottom - r, 0);
  s -= corner;
  if (s <= across) return { x: right - r - s, y: bottom };
  s -= across;
  if (s <= corner) return arc(x + r, bottom - r, Math.PI / 2);
  s -= corner;
  if (s <= down) return { x, y: bottom - r - s };
  s -= down;
  return arc(x + r, y + r, Math.PI);
}
