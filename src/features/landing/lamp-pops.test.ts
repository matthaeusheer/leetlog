import { describe, expect, it } from "vitest";
import {
  ARROW_LIFE,
  arrowLook,
  type Direction,
  driftOffset,
  labelY,
  laserProfile,
  MARK_RECTS,
  PERIOD,
  POP_LIFE,
  POP_X,
  planArrow,
  popLook,
  popX,
  rowY,
  spawnPop,
} from "./lamp-pops";

const space = { halfWidth: 50, halfHeight: 25, labelWidth: () => 5, labelHeight: 1 };
const all: Direction[] = ["up", "down"];

describe("driftOffset", () => {
  it("drifts left and wraps seamlessly after one period", () => {
    expect(driftOffset(0)).toBeCloseTo(0, 9);
    expect(driftOffset(1)).toBeLessThan(0);
    expect(driftOffset(10)).toBeGreaterThan(driftOffset(20) - 1e-9);
    expect(driftOffset(10000)).toBeGreaterThan(-PERIOD);
  });
});

describe("popLook", () => {
  it("scales in, holds, then fades out and is gone at the end of its life", () => {
    expect(popLook(0, 3).scale).toBeCloseTo(0, 9);
    expect(popLook(0.28, 3)).toMatchObject({ scale: 1, alpha: 1 });
    expect(popLook(1.5, 3)).toMatchObject({ scale: 1, alpha: 1 });
    expect(popLook(2.65, 3).alpha).toBeLessThan(0.5);
    expect(popLook(3, 3)).toEqual({ scale: 0, alpha: 0 });
  });
});

describe("arrowLook", () => {
  it("fades the label in, grows the laser, and is gone well before the day", () => {
    expect(arrowLook(0).label).toBe(0);
    expect(arrowLook(0.1).grow).toBe(0);
    expect(arrowLook(0.3).grow).toBeGreaterThan(0);
    expect(arrowLook(1)).toMatchObject({ grow: 1, label: 1, alpha: 1 });
    expect(arrowLook(ARROW_LIFE - 0.05).alpha).toBeLessThan(0.15);
    expect(arrowLook(ARROW_LIFE)).toMatchObject({ label: 0, alpha: 0 });
    expect(ARROW_LIFE).toBeLessThan(POP_LIFE.min);
  });
});

describe("laserProfile", () => {
  it("is transparent at both ends and strongest in the middle", () => {
    expect(laserProfile(0)).toBeCloseTo(0, 9);
    expect(laserProfile(1)).toBeCloseTo(0, 9);
    expect(laserProfile(0.5)).toBeCloseTo(1, 9);
    expect(laserProfile(0.2)).toBeLessThan(laserProfile(0.4));
  });
});

describe("spawnPop", () => {
  it("lands right of the L's stem and above its bar, drifting with the grid", () => {
    let seed = 7;
    const random = () => {
      seed = (seed * 16807) % 2147483647;
      return seed / 2147483647;
    };
    for (let i = 0; i < 200; i++) {
      const pop = spawnPop(i * 0.37, random);
      expect(popX(pop, pop.born)).toBeGreaterThan(POP_X.min - 1);
      expect(popX(pop, pop.born)).toBeLessThan(POP_X.max + 1);
      expect(pop.y).toBeLessThan(MARK_RECTS[1].y0);
      expect(popX(pop, pop.born + 1)).toBeLessThan(popX(pop, pop.born));
    }
  });
});

describe("planArrow", () => {
  it("never points through the L or off the canvas", () => {
    for (let x = -3; x <= 12; x += 0.5) {
      const arrow = planArrow(x, 0, all, [], space);
      if (!arrow) continue;
      for (const mark of MARK_RECTS) {
        const { rect } = arrow;
        const hit =
          rect.x0 < mark.x1 && rect.x1 > mark.x0 && rect.y0 < mark.y1 && rect.y1 > mark.y0;
        expect(hit).toBe(false);
      }
    }
  });

  it("puts labels just outside the grid, above for Template and below for Pattern", () => {
    expect(planArrow(4, rowY(3), ["up"], [], space)?.label).toBe("Template");
    expect(planArrow(4, rowY(3), ["down"], [], space)?.label).toBe("Pattern");
    expect(labelY("up")).toBeLessThan(rowY(0));
    expect(labelY("down")).toBeGreaterThan(rowY(6));
  });

  it("skips a side whose laser would be a stub, and labels that collide with another arrow", () => {
    expect(planArrow(4, rowY(0), ["up", "down"], [], space)?.direction).toBe("down");
    const first = planArrow(8, rowY(3), ["up"], [], space);
    expect(first).not.toBeNull();
    expect(planArrow(8, rowY(3), ["up"], first ? [first.rect] : [], space)).toBeNull();
  });

  it("gives up rather than leave the canvas", () => {
    expect(planArrow(0, rowY(3), ["up"], [], { ...space, halfHeight: 3 })).toBeNull();
  });
});

describe("planArrow, pitch text", () => {
  it("keeps arrows off the pitch lines to the right of the mark", () => {
    expect(planArrow(12, rowY(3), ["up"], [], space)).toBeNull();
  });
});
