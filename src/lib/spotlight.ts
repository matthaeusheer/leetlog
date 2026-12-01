import { breath, lampClock, shimmer } from "@/lib/lamp-glow";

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

/**
 * The banner's "Create your first log" is spotlit on every Dashboard visit (the banner shows only
 * while no Problem is saved), until a banner action hands the Spotlight to a nav item.
 */
export function spotlightsCreateFirstLog(state: Pick<SpotlightState, "nav">) {
  return state.nav === null;
}

/**
 * The first Problem was just saved in the Tracker: its saved count went from 0 to 1 in this
 * visit, which opened with none (`opened`). So never on a reload, nor when a failed delete puts
 * the only Problem back.
 */
export function firstProblemSaved({
  opened,
  before,
  after,
  demo,
}: {
  opened: number;
  before: number;
  after: number;
  demo: boolean;
}) {
  return opened === 0 && before === 0 && after > 0 && !demo;
}

/**
 * Whether an event on the spotlit control ends its Spotlight at once (no fade out): a press, or
 * Enter / Space on it. Only reaching it (hover, Tab) leaves it glowing.
 */
export function spotlightEndsOn(event: { type: string; key?: string }) {
  if (event.type === "pointerdown") return true;
  return event.type === "keydown" && (event.key === "Enter" || event.key === " ");
}

/** The pages a Get-started banner action points at. */
export type SpotlightTarget = "/tracker" | "/templates" | "/patterns";

/** The nav items a Spotlight points at: a banner action's page, or the Dashboard. */
export type SpotlightNav = SpotlightTarget | "/";

export type SpotlightState = {
  pathname: string;
  /** The nav item spotlit (banner action, first saved Problem), until the next navigation. */
  nav: SpotlightNav | null;
  /** The page reached through a banner action's nav item: its create button is spotlit once. */
  arrival: SpotlightTarget | null;
  /** Changes with every nav Spotlight, so it runs again. */
  run: number;
  /** The first saved Problem has spotlit the Dashboard: never again while the app is open. */
  firstSaved: boolean;
};

export type SpotlightEvent =
  | { type: "banner"; target: SpotlightTarget }
  | { type: "pathname"; pathname: string }
  /** The spotlit create button was used. */
  | { type: "used" }
  /** The first Problem was saved in the Tracker (`firstProblemSaved`). */
  | { type: "first-saved" };

export function initialSpotlight(pathname: string): SpotlightState {
  return { pathname, nav: null, arrival: null, run: 0, firstSaved: false };
}

export function spotlightReducer(state: SpotlightState, event: SpotlightEvent): SpotlightState {
  switch (event.type) {
    case "banner":
      return { ...state, nav: event.target, arrival: null, run: state.run + 1 };
    case "first-saved":
      if (state.firstSaved) return state;
      return { ...state, nav: "/", arrival: null, run: state.run + 1, firstSaved: true };
    case "pathname":
      if (event.pathname === state.pathname) return state;
      return {
        ...state,
        pathname: event.pathname,
        nav: null,
        // The Dashboard has no create button to hand on to.
        arrival: state.nav !== "/" && state.nav === event.pathname ? state.nav : null,
      };
    case "used":
      return state.arrival ? { ...state, arrival: null } : state;
  }
}

/**
 * The light lives ~4.9 s: in over 0.7 s, out from 3.9 s. On top of the lamp's breath it swells
 * twice, like the hero's lamp when the pointer nears the mark: quickly up, slowly back. The page
 * dims for the first two seconds.
 */
const FADE_IN_MS = 700;
const FADE_OUT_FROM_MS = 3900;
const DONE_MS = 4900;
/** Brightness between swells, as the hero's lamp with no pointer (`GLOW_IDLE`). */
const IDLE = 0.7;
/** Each swell: its peak, how long it takes to rise and to settle (ms), and its height. */
const SWELLS = [
  { peak: 1100, rise: 450, fall: 800, height: 1 },
  { peak: 3000, rise: 500, fall: 800, height: 0.85 },
] as const;
const DIM = 0.4;
const DIM_IN_MS = 400;
const DIM_OUT_FROM_MS = 1400;
const DIM_DONE_MS = 2000;

const clamp01 = (value: number) => Math.min(1, Math.max(0, value));
/** 0 → 1 with no jolt at either end. */
const smooth = (value: number) => {
  const t = clamp01(value);
  return t * t * (3 - 2 * t);
};

export type SpotlightFrame = {
  /** Seconds on the lamp's clock: the patches of light drift on it. */
  time: number;
  /** The light's brightness, fades and swells included (0..1). */
  intensity: number;
  /** The lamp's breath, 0.8..1: multiplies the brightness. */
  breath: number;
  /** How far the swell has the halo reach out (0..1). */
  swell: number;
  /** Which side of the control is brighter, as an angle (radians, 0 = right, clockwise). */
  lean: number;
  /** The dim layer's opacity over the rest of the page. */
  dim: number;
  done: boolean;
};

export function spotlightFrame(ms: number): SpotlightFrame {
  const time = lampClock(ms);
  const presence =
    smooth(ms / FADE_IN_MS) * (1 - smooth((ms - FADE_OUT_FROM_MS) / (DONE_MS - FADE_OUT_FROM_MS)));
  // Swells overlap as light does: each lifts what is left below full.
  const swell =
    1 -
    SWELLS.reduce((rest, { peak, rise, fall, height }) => {
      const width = ms < peak ? rise : fall;
      return rest * (1 - height * Math.exp(-(((ms - peak) / width) ** 2)));
    }, 1);
  const dim =
    DIM *
    smooth(ms / DIM_IN_MS) *
    (1 - smooth((ms - DIM_OUT_FROM_MS) / (DIM_DONE_MS - DIM_OUT_FROM_MS)));
  return {
    time,
    intensity: presence * (IDLE + (1 - IDLE) * swell),
    breath: breath(time),
    swell,
    // Wanders on two slow sines, like a pointer idling near the control.
    lean: 2.4 + 1.4 * Math.sin(time * 0.55) + 0.5 * Math.sin(time * 1.1 + 2),
    dim,
    done: ms >= DONE_MS,
  };
}

/**
 * Where the light sits: `outside` a light or solid control (primary buttons), spilling onto the
 * page round it; or `inside` a dark or ghost control (nav items, the menu button), held within
 * it so it never reaches a neighbour.
 */
export type SpotlightPlacement = "outside" | "inside";

type Rect = { left: number; top: number; width: number; height: number };

/** A control's box with its corner radius, capped at a pill. */
export type ControlBox = { x: number; y: number; width: number; height: number; radius: number };

export function controlBox(rect: Rect, radius: number): ControlBox {
  const { left: x, top: y, width, height } = rect;
  return { x, y, width, height, radius: Math.min(Math.max(radius, 0), width / 2, height / 2) };
}

/** Signed distance from a point to a control's rounded edge: positive outside, negative inside. */
export function edgeDistance(px: number, py: number, box: ControlBox) {
  const { x, y, width, height, radius } = box;
  const qx = Math.abs(px - (x + width / 2)) - width / 2 + radius;
  const qy = Math.abs(py - (y + height / 2)) - height / 2 + radius;
  const outside = Math.hypot(Math.max(qx, 0), Math.max(qy, 0));
  return outside + Math.min(Math.max(qx, qy), 0) - radius;
}

/**
 * The light's falloffs, in px from the control's edge into the lit side: a tight rim, a halo
 * that reaches further while the light swells, and (outside only) a faint wide wash; all of it
 * gone by `reach`, so the canvas round the control never shows its own edge.
 */
const FALLOFF: Record<
  SpotlightPlacement,
  { rim: number; halo: number; haloSwell: number; wash: number; reach: number }
> = {
  outside: { rim: 2.5, halo: 10, haloSwell: 6, wash: 24, reach: 56 },
  inside: { rim: 1.6, halo: 4.5, haloSwell: 3, wash: 0, reach: Number.POSITIVE_INFINITY },
};
/** How far outside the control the light reaches: the canvas's margin. */
export const SPOTLIGHT_REACH = FALLOFF.outside.reach;
/** How much brighter the side the light leans to is, and softer the far side (± share). */
const FACING = 0.45;
/** Peak strength of the rim, the halo and the wash, as the hero lamp's rim and halo. */
const RIM = 0.95;
const HALO = 0.5;
const WASH = 0.16;
/**
 * The px per unit of the lamp's shimmer: a quarter of the control's height, within these bounds,
 * so a control shows two or three patches along its length.
 */
const SHIMMER_UNIT = { min: 5, max: 9 } as const;

export type SpotlightLight = {
  /** The tight rim at the edge, 0..1. */
  rim: number;
  /** The halo spilling from it, 0..1. */
  halo: number;
};

/**
 * The Spotlight's light at a point (page px), after the hero's lamp (`lightAt` in
 * features/landing/lamp-light.ts): it hugs the control's edge, patches of it drift round on the
 * lamp's shimmer, and one side, wandering, is brighter. Points on the unlit side of the edge
 * carry the edge's light, so the drawn field stays bright up to the edge; the canvas clips them.
 */
export function spotlightLight(
  px: number,
  py: number,
  box: ControlBox,
  placement: SpotlightPlacement,
  frame: Pick<SpotlightFrame, "time" | "intensity" | "breath" | "swell" | "lean">,
): SpotlightLight {
  const strength = frame.intensity * frame.breath;
  if (strength <= 0) return { rim: 0, halo: 0 };
  const falloff = FALLOFF[placement];
  const distance = edgeDistance(px, py, box);
  const lit = Math.max(0, placement === "outside" ? distance : -distance);
  // Gone by `reach`: no edge where the canvas ends.
  const fade = 1 - smooth(lit / falloff.reach);
  if (fade <= 0) return { rim: 0, halo: 0 };
  const dx = px - (box.x + box.width / 2);
  const dy = py - (box.y + box.height / 2);
  // The side this point is on against the lean: +1 the bright side, -1 the far one.
  const side =
    (dx / (box.width / 2)) * Math.cos(frame.lean) + (dy / (box.height / 2)) * Math.sin(frame.lean);
  const facing = 1 + FACING * Math.max(-1, Math.min(1, side));
  const unit = Math.min(Math.max(box.height / 4, SHIMMER_UNIT.min), SHIMMER_UNIT.max);
  const flicker = shimmer(dx / unit, dy / unit, frame.time);
  const halo = falloff.halo + falloff.haloSwell * frame.swell;
  const wash = falloff.wash ? WASH * Math.exp(-lit / falloff.wash) : 0;
  return {
    rim: Math.min(1, strength * fade * RIM * Math.exp(-lit / falloff.rim) * facing * flicker),
    halo: Math.min(1, strength * fade * (HALO * Math.exp(-lit / halo) * facing * flicker + wash)),
  };
}
