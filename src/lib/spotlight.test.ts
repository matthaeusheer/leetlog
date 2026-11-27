import { describe, expect, it } from "vitest";
import {
  initialSpotlight,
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
  it("dims the page only during the first second", () => {
    expect(spotlightFrame(0).dim).toBe(0);
    expect(spotlightFrame(500).dim).toBeGreaterThan(0.3);
    expect(spotlightFrame(500).dim).toBeLessThanOrEqual(0.45);
    expect(spotlightFrame(1000).dim).toBe(0);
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

  it("caps the radius at a pill", () => {
    const ring = roundedRect({ left: 0, top: 0, width: 32, height: 32 }, 999, 3);
    expect(ring.box.radius).toBe(19);
    expect(ring.length).toBeCloseTo(2 * Math.PI * 19, 5);
  });
});
