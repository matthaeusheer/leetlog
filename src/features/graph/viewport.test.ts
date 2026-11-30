import { describe, expect, it } from "vitest";
import {
  fit as fitView,
  MAX_ZOOM,
  MIN_ZOOM,
  pinch,
  type TopicLabel,
  type Transform,
  topicLabelBox,
} from "./viewport";

describe("pinch", () => {
  it("scales by the finger spread and keeps the point under the midpoint under it", () => {
    // World origin at screen (100, 100), scale 1. Fingers at (90, 100) and (110, 100) spread to (80, 100) and (120, 100).
    const next = pinch(
      { x: 100, y: 100, k: 1 },
      [
        { x: 90, y: 100 },
        { x: 110, y: 100 },
      ],
      [
        { x: 80, y: 100 },
        { x: 120, y: 100 },
      ],
    );
    expect(next).toEqual({ x: 100, y: 100, k: 2 });
  });

  it("pans with the midpoint while zooming", () => {
    // Midpoint (50, 50) is world (50, 50); fingers move 10 right and spread 1.5x.
    const next = pinch(
      { x: 0, y: 0, k: 1 },
      [
        { x: 40, y: 50 },
        { x: 60, y: 50 },
      ],
      [
        { x: 45, y: 50 },
        { x: 75, y: 50 },
      ],
    );
    // World (50, 50) now sits at screen (60, 50) at scale 1.5.
    expect(next.k).toBe(1.5);
    expect(next.x + 50 * next.k).toBeCloseTo(60);
    expect(next.y + 50 * next.k).toBeCloseTo(50);
  });

  it("clamps the scale like the wheel does", () => {
    const start = { x: 0, y: 0, k: 1 };
    const from = [
      { x: 0, y: 0 },
      { x: 100, y: 0 },
    ] as const;
    expect(pinch(start, from, [from[0], { x: 1000, y: 0 }]).k).toBe(MAX_ZOOM);
    expect(pinch(start, from, [from[0], { x: 1, y: 0 }]).k).toBe(MIN_ZOOM);
  });
});

describe("fit", () => {
  // A ring of 8 topics at radius 320, each with a 130px-wide label at 13px.
  const ring = Array.from({ length: 8 }, (_, index) => {
    const angle = (index / 8) * Math.PI * 2 - Math.PI / 2;
    return { x: Math.cos(angle) * 320, y: Math.sin(angle) * 320, r: 8, width: 130 };
  });

  const screenBoxes = (view: Transform, labels: TopicLabel[] = ring) =>
    labels.map((label) => {
      const box = topicLabelBox(label, view.k);
      return {
        left: view.x + box.left * view.k,
        right: view.x + box.right * view.k,
        top: view.y + box.top * view.k,
        bottom: view.y + box.bottom * view.k,
      };
    });

  it("keeps the desktop scale when the labels already fit", () => {
    const size = { width: 1150, height: 690 };
    expect(fitView(size, ring)).toEqual({ x: 575, y: 345, k: 690 / 860 });
  });

  it("shrinks the wheel on a phone until no label is clipped", () => {
    const size = { width: 337, height: 600 };
    const view = fitView(size, ring);
    expect(view.k).toBeLessThan(337 / 860);
    for (const box of screenBoxes(view)) {
      expect(box.left).toBeGreaterThanOrEqual(0);
      expect(box.right).toBeLessThanOrEqual(size.width);
      expect(box.top).toBeGreaterThanOrEqual(0);
      expect(box.bottom).toBeLessThanOrEqual(size.height);
    }
    // ...but not more than needed: the widest side comes within a few pixels of the edge.
    const right = Math.max(...screenBoxes(view).map((box) => box.right));
    expect(right).toBeGreaterThan(size.width - 16);
  });

  it("shrinks below the desktop scale on a wide canvas only when long labels would clip", () => {
    const size = { width: 1150, height: 690 };
    const long = ring.map((label) => ({ ...label, width: 400 }));
    const view = fitView(size, long);
    expect(view.k).toBeLessThan(690 / 860);
    for (const box of screenBoxes(view, long)) {
      expect(box.left).toBeGreaterThanOrEqual(0);
      expect(box.right).toBeLessThanOrEqual(size.width);
    }
  });

  it("keeps the top labels clear of the toolbar inset", () => {
    const size = { width: 1400, height: 500 };
    const inset = 52;
    const view = fitView(size, ring, inset);
    expect(view.k).toBeLessThan(fitView(size, ring).k);
    for (const box of screenBoxes(view)) expect(box.top).toBeGreaterThanOrEqual(inset);
  });

  it("never goes below the minimum zoom, even when nothing fits", () => {
    expect(fitView({ width: 40, height: 40 }, ring).k).toBe(MIN_ZOOM);
  });
});
