import { describe, expect, it } from "vitest";
import {
  initialSpotlight,
  ringPoint,
  roundedRect,
  showGetStartedBanner,
  spotlightFrame,
  spotlightReducer,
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

  it("runs 3 laps in about 4.5 s, then is done", () => {
    expect(spotlightFrame(0).laps).toBe(0);
    expect(spotlightFrame(2250).laps).toBeCloseTo(1.5, 5);
    expect(spotlightFrame(4500).laps).toBe(3);
    expect(spotlightFrame(4400).done).toBe(false);
    expect(spotlightFrame(6000).done).toBe(true);
  });

  it("eases in and out: slower at the ends than in the middle", () => {
    const speed = (ms: number) => spotlightFrame(ms + 10).laps - spotlightFrame(ms).laps;
    expect(speed(100)).toBeLessThan(speed(2200));
    expect(speed(4300)).toBeLessThan(speed(2200));
    expect(speed(0)).toBeGreaterThan(0);
  });

  it("fades the light in at the start and out at the end", () => {
    expect(spotlightFrame(0).opacity).toBe(0);
    expect(spotlightFrame(2000).opacity).toBe(1);
    expect(spotlightFrame(4700).opacity).toBeLessThan(1);
    expect(spotlightFrame(6000).opacity).toBe(0);
  });

  it("stretches the tail while the light is fast", () => {
    expect(spotlightFrame(2250).tail).toBeGreaterThan(spotlightFrame(100).tail);
  });
});

describe("roundedRect", () => {
  it("draws a closed path a gap outside the control, following its radius", () => {
    const ring = roundedRect({ left: 10, top: 20, width: 100, height: 40 }, 6, 4);
    expect(ring.d.startsWith("M")).toBe(true);
    expect(ring.d.endsWith("Z")).toBe(true);
    // 108×48 with radius 10: 2·(88 + 28) straight + one full circle of radius 10.
    expect(ring.length).toBeCloseTo(232 + 2 * Math.PI * 10, 5);
    expect(ring.box).toEqual({ x: 6, y: 16, width: 108, height: 48, radius: 10 });
  });

  it("draws a ring inside the control for a negative gap, its radius shrinking with it", () => {
    const ring = roundedRect({ left: 10, top: 20, width: 100, height: 40 }, 6, -2);
    expect(ring.box).toEqual({ x: 12, y: 22, width: 96, height: 36, radius: 4 });
    // 2·(88 + 28) straight + one full circle of radius 4.
    expect(ring.length).toBeCloseTo(232 + 2 * Math.PI * 4, 5);
  });

  it("keeps square corners square when inset", () => {
    const ring = roundedRect({ left: 0, top: 0, width: 20, height: 10 }, 0, -2);
    expect(ring.box.radius).toBe(0);
    expect(ring.length).toBeCloseTo(2 * 16 + 2 * 6, 5);
  });

  it("caps the radius at a pill", () => {
    const ring = roundedRect({ left: 0, top: 0, width: 32, height: 32 }, 999, 3);
    expect(ring.box.radius).toBe(19);
    expect(ring.length).toBeCloseTo(2 * Math.PI * 19, 5);
  });
});

describe("ringPoint", () => {
  // 108×48 with radius 10, from the top-left end of the top edge, clockwise.
  const ring = roundedRect({ left: 10, top: 20, width: 100, height: 40 }, 6, 4);
  const at = (distance: number) => ringPoint(ring, distance);

  it("starts at the top-left end of the top edge", () => {
    expect(at(0)).toEqual({ x: 16, y: 16 });
  });

  it("runs along the top edge", () => {
    expect(at(40)).toEqual({ x: 56, y: 16 });
  });

  it("follows the corner arc", () => {
    // Halfway round the top-right corner: 45° on a circle of radius 10 centred at (104, 26).
    const point = at(88 + (Math.PI * 10) / 4);
    expect(point.x).toBeCloseTo(104 + 10 * Math.SQRT1_2, 5);
    expect(point.y).toBeCloseTo(26 - 10 * Math.SQRT1_2, 5);
  });

  it("runs down the right edge and back along the bottom", () => {
    const corner = (Math.PI * 10) / 2;
    expect(at(88 + corner + 10).x).toBeCloseTo(114, 5);
    expect(at(88 + corner + 10).y).toBeCloseTo(36, 5);
    expect(at(88 + 2 * corner + 28 + 8).x).toBeCloseTo(96, 5);
    expect(at(88 + 2 * corner + 28 + 8).y).toBeCloseTo(64, 5);
  });

  it("wraps round, also behind the start", () => {
    expect(at(ring.length + 40).x).toBeCloseTo(56, 5);
    expect(at(ring.length + 40).y).toBeCloseTo(16, 5);
    // 2px before the start: on the left end of the top-left arc, still near the top edge.
    expect(at(-2).x).toBeLessThan(16);
    expect(at(-2).y).toBeGreaterThan(16);
    expect(at(-2).y).toBeLessThan(17);
  });

  it("handles square corners", () => {
    const square = roundedRect({ left: 0, top: 0, width: 20, height: 10 }, 0, 0);
    expect(ringPoint(square, 25)).toEqual({ x: 20, y: 5 });
    expect(ringPoint(square, 35)).toEqual({ x: 15, y: 10 });
  });
});
