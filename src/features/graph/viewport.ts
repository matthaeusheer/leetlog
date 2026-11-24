/**
 * Pure view math for the graph canvas: a transform maps world (x, y) to
 * screen (x * k + tx, y * k + ty).
 */

export type Transform = { x: number; y: number; k: number };
export type Point = { x: number; y: number };

export const MIN_ZOOM = 0.3;
export const MAX_ZOOM = 5;

const clampZoom = (k: number) => Math.min(MAX_ZOOM, Math.max(MIN_ZOOM, k));

/** Zoom by `factor` around the screen point `at`, which stays put. */
export function zoomAt(start: Transform, at: Point, factor: number): Transform {
  const k = clampZoom(start.k * factor);
  return {
    k,
    x: at.x - ((at.x - start.x) / start.k) * k,
    y: at.y - ((at.y - start.y) / start.k) * k,
  };
}

/**
 * Two-finger pinch: scale by how far the fingers spread since `from`, and
 * keep the world point that was under their midpoint under the new midpoint.
 */
export function pinch(
  start: Transform,
  from: readonly [Point, Point],
  to: readonly [Point, Point],
): Transform {
  const spread = (pair: readonly [Point, Point]) =>
    Math.hypot(pair[1].x - pair[0].x, pair[1].y - pair[0].y);
  const mid = (pair: readonly [Point, Point]) => ({
    x: (pair[0].x + pair[1].x) / 2,
    y: (pair[0].y + pair[1].y) / 2,
  });
  const a = mid(from);
  const b = mid(to);
  const zoomed = zoomAt(start, a, spread(to) / Math.max(spread(from), 1));
  return { k: zoomed.k, x: zoomed.x + b.x - a.x, y: zoomed.y + b.y - a.y };
}

/** Topic ring radius (world units). */
export const RING = 320;

/** Screen font size (px) of a topic label at full size. */
export const TOPIC_LABEL_PX = 13;

/** A topic's label: its node's world position and radius, and the text width at TOPIC_LABEL_PX. */
export type TopicLabel = { x: number; y: number; r: number; width: number };

/** World font size of a topic label: TOPIC_LABEL_PX on screen, shrinking with the wheel below k = 0.7. */
export const topicFontSize = (k: number) => TOPIC_LABEL_PX / Math.max(k, 0.7);

/**
 * Where a topic's label sits, outward from the ring: beside the node on the
 * sides, above or below it near the top and bottom, where neighbours sit side
 * by side (growing away from the vertical axis so their labels diverge).
 */
export function topicLabelAnchor(
  node: { x: number; y: number; r: number },
  k: number,
): { x: number; y: number; align: CanvasTextAlign } {
  const gap = node.r + 6 / k;
  const angle = Math.atan2(node.y, node.x);
  if (Math.abs(Math.sin(angle)) > 0.82) {
    const offset = gap + 4 / k;
    return {
      x: node.x,
      y: node.y + (node.y > 0 ? offset : -offset),
      align: node.x < -10 ? "right" : node.x > 10 ? "left" : "center",
    };
  }
  const right = node.x >= 0;
  return { x: node.x + (right ? gap : -gap), y: node.y, align: right ? "left" : "right" };
}

/** A topic label's world-space box at scale `k` (text drawn with a middle baseline). */
export function topicLabelBox(label: TopicLabel, k: number) {
  const anchor = topicLabelAnchor(label, k);
  const size = topicFontSize(k);
  const width = (label.width * size) / TOPIC_LABEL_PX;
  const left =
    anchor.align === "left"
      ? anchor.x
      : anchor.align === "right"
        ? anchor.x - width
        : anchor.x - width / 2;
  return { left, right: left + width, top: anchor.y - size / 2, bottom: anchor.y + size / 2 };
}

const EDGE = 8; // screen px kept clear around the labels

/**
 * The view that centres the wheel: the usual scale (ring plus a margin for
 * labels), shrunk on narrow canvases until no topic label is clipped or runs
 * under the top `inset` (the floating toolbar). Never below MIN_ZOOM, so a
 * canvas too small to fit everything still gets a usable view.
 */
export function fit(
  size: { width: number; height: number },
  labels: TopicLabel[],
  inset = 0,
): Transform {
  const center = { x: size.width / 2, y: size.height / 2 };
  const fits = (k: number) =>
    labels.every((label) => {
      const box = topicLabelBox(label, k);
      return (
        center.x + box.left * k >= EDGE &&
        center.x + box.right * k <= size.width - EDGE &&
        center.y + box.top * k >= inset + EDGE &&
        center.y + box.bottom * k <= size.height - EDGE
      );
    });
  const extent = RING + 110;
  let k = Math.min(size.width / (extent * 2), size.height / (extent * 2), 1.6);
  if (!fits(k)) {
    // Largest scale that fits, by bisection (the label size isn't linear in k).
    let low = 0;
    let high = k;
    for (let step = 0; step < 30; step++) {
      const mid = (low + high) / 2;
      if (fits(mid)) low = mid;
      else high = mid;
    }
    k = low;
  }
  return { ...center, k: Math.max(MIN_ZOOM, k) };
}
