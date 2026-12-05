import { describe, expect, it } from "vitest";
import {
  controlBox,
  edgeDistance,
  firstProblemSaved,
  initialSpotlight,
  SPOTLIGHT_REACH,
  showGetStartedBanner,
  spotlightEndsOn,
  spotlightFrame,
  spotlightLight,
  spotlightReducer,
  spotlightsCreateFirstLog,
  spotlightsLogAttempt,
} from "./spotlight";

describe("showGetStartedBanner", () => {
  it("shows while the user has no saved Problem", () => {
    expect(showGetStartedBanner({ problemCount: 0, demo: false })).toBe(true);
  });
  it("is gone once a Problem is saved", () => {
    expect(showGetStartedBanner({ problemCount: 1, demo: false })).toBe(false);
  });
  it("never shows in the Demo", () => {
    expect(showGetStartedBanner({ problemCount: 0, demo: true })).toBe(false);
  });
});

describe("spotlightsLogAttempt", () => {
  it("spotlights Log attempt on every Tracker visit while no Problem is saved", () => {
    expect(spotlightsLogAttempt({ problemCount: 0, demo: false })).toBe(true);
    expect(spotlightsLogAttempt({ problemCount: 2, demo: false })).toBe(false);
    expect(spotlightsLogAttempt({ problemCount: 0, demo: true })).toBe(false);
  });
});

describe("spotlightsCreateFirstLog", () => {
  it("spotlights Create your first log on every Dashboard visit", () => {
    expect(spotlightsCreateFirstLog(initialSpotlight("/"))).toBe(true);
  });
  it("gives way once a banner action spotlights a nav item", () => {
    const state = spotlightReducer(initialSpotlight("/"), { type: "banner", target: "/patterns" });
    expect(spotlightsCreateFirstLog(state)).toBe(false);
  });
  it("runs again on the next visit to the Dashboard", () => {
    const banner = spotlightReducer(initialSpotlight("/"), { type: "banner", target: "/tracker" });
    const go = (state: typeof banner, pathname: string) =>
      spotlightReducer(state, { type: "pathname", pathname });
    expect(spotlightsCreateFirstLog(go(go(banner, "/tracker"), "/"))).toBe(true);
  });
});

describe("firstProblemSaved", () => {
  // A visit that opened with no saved Problem.
  const fresh = { opened: 0, demo: false };

  it("is the moment the saved Problem count goes from 0 to 1", () => {
    expect(firstProblemSaved({ ...fresh, before: 0, after: 1 })).toBe(true);
  });
  it("is not a later save", () => {
    expect(firstProblemSaved({ ...fresh, before: 1, after: 2 })).toBe(false);
  });
  it("is not a deletion, nor nothing saved yet", () => {
    expect(firstProblemSaved({ ...fresh, before: 1, after: 0 })).toBe(false);
    expect(firstProblemSaved({ ...fresh, before: 0, after: 0 })).toBe(false);
  });
  it("is never in a visit that opened with Problems saved: a reload, a failed delete put back", () => {
    expect(firstProblemSaved({ opened: 1, before: 1, after: 1, demo: false })).toBe(false);
    expect(firstProblemSaved({ opened: 1, before: 0, after: 1, demo: false })).toBe(false);
  });
  it("never in the Demo", () => {
    expect(firstProblemSaved({ opened: 0, before: 0, after: 1, demo: true })).toBe(false);
  });
});

describe("spotlightEndsOn", () => {
  it("ends the moment its control is pressed or activated from the keyboard", () => {
    expect(spotlightEndsOn({ type: "pointerdown" })).toBe(true);
    expect(spotlightEndsOn({ type: "keydown", key: "Enter" })).toBe(true);
    expect(spotlightEndsOn({ type: "keydown", key: " " })).toBe(true);
  });
  it("keeps glowing while the control is only reached", () => {
    expect(spotlightEndsOn({ type: "keydown", key: "Tab" })).toBe(false);
    expect(spotlightEndsOn({ type: "focus" })).toBe(false);
    expect(spotlightEndsOn({ type: "pointerenter" })).toBe(false);
  });
});

describe("spotlightReducer", () => {
  const onDashboard = initialSpotlight("/");
  const go = (state: ReturnType<typeof initialSpotlight>, pathname: string) =>
    spotlightReducer(state, { type: "pathname", pathname });

  it("starts with nothing spotlit", () => {
    expect(onDashboard).toMatchObject({ nav: null, arrival: null });
  });

  it("a banner action spotlights that page's nav item", () => {
    const state = spotlightReducer(onDashboard, { type: "banner", target: "/templates" });
    expect(state).toMatchObject({ nav: "/templates", arrival: null });
  });

  it("each banner action runs the Spotlight again, also for the same target", () => {
    const once = spotlightReducer(onDashboard, { type: "banner", target: "/patterns" });
    const twice = spotlightReducer(once, { type: "banner", target: "/patterns" });
    expect(twice.run).not.toBe(once.run);
  });

  it("arriving at the spotlit page hands the Spotlight to its create button", () => {
    const banner = spotlightReducer(onDashboard, { type: "banner", target: "/templates" });
    expect(go(banner, "/templates")).toMatchObject({ nav: null, arrival: "/templates" });
  });

  it("going anywhere else drops the Spotlight", () => {
    const banner = spotlightReducer(onDashboard, { type: "banner", target: "/templates" });
    expect(go(banner, "/patterns")).toMatchObject({ nav: null, arrival: null });
  });

  it("the hand-off is one-shot: a later visit to the page spotlights nothing", () => {
    const banner = spotlightReducer(onDashboard, { type: "banner", target: "/patterns" });
    const away = go(go(banner, "/patterns"), "/");
    expect(go(away, "/patterns")).toMatchObject({ nav: null, arrival: null });
  });

  it("the first saved Problem spotlights the Dashboard nav item", () => {
    const onTracker = initialSpotlight("/tracker");
    const state = spotlightReducer(onTracker, { type: "first-saved" });
    expect(state).toMatchObject({ nav: "/", arrival: null });
    expect(state.run).not.toBe(onTracker.run);
  });

  it("the Dashboard's Spotlight hands nothing on when the Dashboard is reached", () => {
    const saved = spotlightReducer(initialSpotlight("/tracker"), { type: "first-saved" });
    expect(go(saved, "/")).toMatchObject({ nav: null, arrival: null });
  });

  it("spotlights the Dashboard only once, even if the first Problem is deleted and saved again", () => {
    const once = go(
      go(spotlightReducer(initialSpotlight("/tracker"), { type: "first-saved" }), "/"),
      "/tracker",
    );
    expect(spotlightReducer(once, { type: "first-saved" })).toBe(once);
  });

  it("opening the create button ends the hand-off", () => {
    const arrived = go(
      spotlightReducer(onDashboard, { type: "banner", target: "/patterns" }),
      "/patterns",
    );
    expect(spotlightReducer(arrived, { type: "used" })).toMatchObject({ arrival: null });
  });
});

describe("spotlightFrame", () => {
  it("dims the page for about two seconds, fading in and out", () => {
    expect(spotlightFrame(0).dim).toBe(0);
    expect(spotlightFrame(150).dim).toBeGreaterThan(0);
    expect(spotlightFrame(150).dim).toBeLessThan(spotlightFrame(1000).dim);
    expect(spotlightFrame(1000).dim).toBeGreaterThan(0.3);
    expect(spotlightFrame(1000).dim).toBeLessThanOrEqual(0.45);
    expect(spotlightFrame(1800).dim).toBeGreaterThan(0);
    expect(spotlightFrame(1800).dim).toBeLessThan(spotlightFrame(1000).dim);
    expect(spotlightFrame(2000).dim).toBe(0);
    expect(spotlightFrame(3000).dim).toBe(0);
  });

  it("fades the light in, then out, and is done in under five seconds", () => {
    expect(spotlightFrame(0).intensity).toBe(0);
    expect(spotlightFrame(200).intensity).toBeGreaterThan(0);
    expect(spotlightFrame(200).intensity).toBeLessThan(spotlightFrame(600).intensity);
    expect(spotlightFrame(4500).intensity).toBeLessThan(spotlightFrame(3500).intensity);
    expect(spotlightFrame(4800).done).toBe(false);
    expect(spotlightFrame(4900).done).toBe(true);
    expect(spotlightFrame(4900).intensity).toBe(0);
  });

  // Like the hero's lamp as the pointer nears the mark and leaves it again.
  it("swells to full brightness twice and eases back in between, never past full", () => {
    const at = (ms: number) => spotlightFrame(ms).intensity;
    const run = Array.from({ length: 490 }, (_, i) => at(i * 10));
    expect(Math.max(...run)).toBeLessThanOrEqual(1);
    expect(at(1100)).toBeGreaterThan(0.9);
    expect(at(2100)).toBeLessThan(at(1100) - 0.15);
    expect(at(3000)).toBeGreaterThan(at(2100) + 0.1);
  });

  it("never jumps: brightness and drift change smoothly frame to frame", () => {
    for (let ms = 0; ms < 4900; ms += 16) {
      const now = spotlightFrame(ms);
      const next = spotlightFrame(ms + 16);
      expect(Math.abs(next.intensity - now.intensity)).toBeLessThan(0.04);
      expect(Math.abs(next.lean - now.lean)).toBeLessThan(0.05);
    }
  });

  it("breathes even while the swell holds still", () => {
    expect(spotlightFrame(1000).breath).not.toBeCloseTo(spotlightFrame(2500).breath, 2);
    for (let ms = 0; ms < 4900; ms += 50) {
      expect(spotlightFrame(ms).breath).toBeGreaterThanOrEqual(0.8);
      expect(spotlightFrame(ms).breath).toBeLessThanOrEqual(1);
    }
  });

  it("lets the brighter side wander round the control, without spinning", () => {
    const leans = Array.from({ length: 49 }, (_, i) => spotlightFrame(i * 100).lean);
    const span = Math.max(...leans) - Math.min(...leans);
    expect(span).toBeGreaterThan(1);
    expect(span).toBeLessThan(Math.PI * 1.5);
  });

  it("runs the patches of light on the lamp's clock", () => {
    expect(spotlightFrame(0).time).toBe(0);
    expect(spotlightFrame(2000).time).toBeCloseTo(3, 9);
  });
});

describe("controlBox", () => {
  it("is the control's box with its corner radius", () => {
    expect(controlBox({ left: 10, top: 20, width: 100, height: 40 }, 6)).toEqual({
      x: 10,
      y: 20,
      width: 100,
      height: 40,
      radius: 6,
    });
  });

  it("caps the radius at a pill", () => {
    expect(controlBox({ left: 0, top: 0, width: 32, height: 32 }, 999).radius).toBe(16);
    expect(controlBox({ left: 0, top: 0, width: 32, height: 32 }, -1).radius).toBe(0);
  });
});

describe("edgeDistance", () => {
  const box = controlBox({ left: 10, top: 20, width: 100, height: 40 }, 10);

  it("is 0 on the edge, positive outside, negative inside", () => {
    expect(edgeDistance(60, 20, box)).toBe(0);
    expect(edgeDistance(60, 10, box)).toBe(10);
    expect(edgeDistance(120, 40, box)).toBe(10);
    expect(edgeDistance(60, 25, box)).toBe(-5);
  });

  it("follows the rounded corners", () => {
    // The box's own corner is √2·10 − 10 from the arc of radius 10.
    expect(edgeDistance(10, 20, box)).toBeCloseTo(Math.SQRT2 * 10 - 10, 9);
  });
});

describe("spotlightLight", () => {
  // A 120×36 button, 8px corners, at full brightness.
  const box = controlBox({ left: 100, top: 100, width: 120, height: 36 }, 8);
  const full = { ...spotlightFrame(1100), breath: 1 };
  const total = (light: { rim: number; halo: number }) => light.rim + light.halo;
  const above = (gap: number, frame = full) =>
    total(spotlightLight(160, 100 - gap, box, "outside", frame));

  it("hugs the control: brightest at its edge, fading outward to nothing", () => {
    expect(above(0)).toBeGreaterThan(above(4));
    expect(above(4)).toBeGreaterThan(above(12));
    expect(above(12)).toBeGreaterThan(above(24));
    expect(above(SPOTLIGHT_REACH - 6)).toBeLessThan(0.01);
    expect(above(SPOTLIGHT_REACH)).toBe(0);
  });

  it("carries the edge's light under the control, which the canvas clips away", () => {
    const edge = total(spotlightLight(160, 100, box, "outside", full));
    expect(total(spotlightLight(160, 103, box, "outside", full))).toBeGreaterThan(edge * 0.9);
  });

  it("inside a nav item, fades inward from the item's edge", () => {
    const inside = (depth: number) => total(spotlightLight(160, 100 + depth, box, "inside", full));
    expect(inside(0)).toBeGreaterThan(inside(3));
    expect(inside(3)).toBeGreaterThan(inside(10));
  });

  it("reaches further while it swells", () => {
    expect(above(16, { ...full, swell: 1 })).toBeGreaterThan(above(16, { ...full, swell: 0 }));
  });

  it("drifts: patches along the edge brighten and fade over time", () => {
    const at = (time: number) => above(0, { ...full, time });
    const run = Array.from({ length: 60 }, (_, i) => at(i * 0.25));
    expect(Math.max(...run) - Math.min(...run)).toBeGreaterThan(0.2);
  });

  it("is brighter on the side it leans to", () => {
    // Averaged over time, so only the lean remains.
    const side = (x: number) =>
      Array.from({ length: 200 }, (_, i) =>
        total(spotlightLight(x, 118, box, "outside", { ...full, time: i * 0.1, lean: 0 })),
      ).reduce((sum, value) => sum + value, 0);
    expect(side(222)).toBeGreaterThan(side(98) * 1.3);
  });

  it("never goes past full, and is dark when the light is", () => {
    for (let x = 90; x < 230; x += 3) {
      const light = spotlightLight(x, 99, box, "outside", full);
      expect(light.rim).toBeLessThanOrEqual(1);
      expect(light.halo).toBeLessThanOrEqual(1);
    }
    expect(total(spotlightLight(160, 100, box, "outside", spotlightFrame(0)))).toBe(0);
  });
});
