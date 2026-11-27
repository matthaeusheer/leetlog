"use client";

import { useEffect, useId, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { ringPoint, roundedRect, spotlightFrame } from "@/lib/spotlight";

/**
 * Where the light runs: `outside` a light or solid control (primary buttons), or `inside` a dark
 * or ghost control (nav items, the menu button), clipped to it so it never reaches a neighbour.
 */
export type SpotlightPlacement = "outside" | "inside";

/** How far outside the control the light runs; negative: inset. */
const GAP: Record<SpotlightPlacement, number> = { outside: 4, inside: -2 };
/** The glow is the ring masked by this many soft blobs, overlapping, so no step ever shows. */
const BLOBS = 24;
/** Blob radius: a share of the ring's height, within these bounds (px). */
const BLOB_MIN = 10;
const BLOB_MAX = 26;

/**
 * The Spotlight (GLOSSARY.md): put it inside the control it points at. A soft glow travels ~3
 * laps along the control's rounded rectangle and fades, with the rest of the page dimmed for the
 * first two seconds. Drawn in a fixed overlay over everything, so it changes no layout and takes
 * no click. Mount it again to run it again. Reduced motion: a still ring
 * (`data-spotlight-still` in tokens.css) for as long as it is mounted, no dim.
 */
export function Spotlight({ placement = "outside" }: { placement?: SpotlightPlacement }) {
  const anchor = useRef<HTMLSpanElement>(null);
  const [target, setTarget] = useState<HTMLElement | null>(null);
  const [reduced, setReduced] = useState<boolean | null>(null);

  useEffect(() => {
    setTarget(anchor.current?.parentElement ?? null);
    setReduced(window.matchMedia("(prefers-reduced-motion: reduce)").matches);
  }, []);

  useEffect(() => {
    if (!target || !reduced) return;
    target.setAttribute("data-spotlight-still", placement);
    return () => target.removeAttribute("data-spotlight-still");
  }, [target, reduced, placement]);

  return (
    <>
      <span ref={anchor} hidden />
      {target && reduced === false
        ? createPortal(<Glow target={target} placement={placement} />, document.body)
        : null}
    </>
  );
}

const setAll = (element: Element | null, attributes: Record<string, number | string>) => {
  for (const [name, value] of Object.entries(attributes))
    element?.setAttribute(name, String(value));
};

/** The moving glow and the dim layer, redrawn every frame from the control's current box. */
function Glow({ target, placement }: { target: HTMLElement; placement: SpotlightPlacement }) {
  const id = useId().replace(/[^a-zA-Z0-9]/g, "");
  const svg = useRef<SVGSVGElement>(null);
  const [done, setDone] = useState(false);

  useEffect(() => {
    const root = svg.current;
    if (!root) return;
    const paths = Array.from(root.querySelectorAll<SVGPathElement>("[data-ring]"));
    const blobs = Array.from(root.querySelectorAll<SVGCircleElement>("[data-blob]"));
    const head = root.querySelector<SVGCircleElement>("[data-head]");
    const cutout = root.querySelector<SVGRectElement>("[data-cutout]");
    const clip = root.querySelector<SVGRectElement>("[data-clip]");
    const dim = root.querySelector<SVGRectElement>("[data-dim]");
    const light = root.querySelector<SVGGElement>("[data-light]");
    // Read once: a control's radius does not change while it is spotlit.
    const radius = Number.parseFloat(getComputedStyle(target).borderTopLeftRadius) || 0;
    let start: number | null = null;
    let frame = 0;

    const draw = (now: number) => {
      start ??= now;
      const at = spotlightFrame(now - start);
      if (at.done) {
        setDone(true);
        return;
      }
      const box = target.getBoundingClientRect();
      // Hidden (the other copy of a rail link, a closed drawer): draw nothing, keep the clock.
      const visible = box.width > 0 && box.height > 0;
      const ring = roundedRect(box, radius, GAP[placement]);
      const control = roundedRect(box, radius, 0).box;
      const distance = at.laps * ring.length;
      const blob = Math.min(Math.max(ring.box.height * 0.7, BLOB_MIN), BLOB_MAX);
      const tail = Math.min(at.tail * ring.length, ring.length * 0.6);
      for (const path of paths) path.setAttribute("d", ring.d);
      blobs.forEach((circle, i) => {
        const share = i / (BLOBS - 1);
        const point = ringPoint(ring, distance - share * tail);
        setAll(circle, {
          cx: point.x,
          cy: point.y,
          r: blob * (1 - 0.35 * share),
          opacity: 0.32 * (1 - share) ** 1.6,
        });
      });
      const front = ringPoint(ring, distance);
      setAll(head, { cx: front.x, cy: front.y, r: blob * 0.75 });
      // The dim spares exactly the control (no undimmed band round it); an inside light is
      // clipped to it.
      for (const rect of [cutout, clip]) {
        setAll(rect, {
          x: control.x,
          y: control.y,
          width: control.width,
          height: control.height,
          rx: control.radius,
        });
      }
      dim?.setAttribute("opacity", String(visible ? at.dim : 0));
      light?.setAttribute("opacity", String(visible ? at.opacity : 0));
      frame = requestAnimationFrame(draw);
    };
    frame = requestAnimationFrame(draw);
    return () => cancelAnimationFrame(frame);
  }, [target, placement]);

  if (done) return null;
  const whole = { maskUnits: "userSpaceOnUse", x: 0, y: 0, width: "100%", height: "100%" } as const;
  return (
    <svg ref={svg} aria-hidden className="spotlight-overlay">
      <defs>
        <mask id={`${id}-cutout`} {...whole}>
          <rect width="100%" height="100%" fill="white" />
          <rect data-cutout fill="black" />
        </mask>
        <radialGradient id={`${id}-soft`}>
          <stop offset="0" stopColor="white" />
          <stop offset="0.45" stopColor="white" stopOpacity="0.7" />
          <stop offset="1" stopColor="white" stopOpacity="0" />
        </radialGradient>
        {/* The glow: soft blobs strung along the ring behind the head, fading out. */}
        <mask id={`${id}-trail`} {...whole}>
          {Array.from({ length: BLOBS }, (_, i) => (
            // biome-ignore lint/suspicious/noArrayIndexKey: a fixed set of blobs, never reordered
            <circle key={i} data-blob fill={`url(#${id}-soft)`} />
          ))}
        </mask>
        <mask id={`${id}-head`} {...whole}>
          <circle data-head fill={`url(#${id}-soft)`} />
        </mask>
        <filter id={`${id}-blur`} x="-50%" y="-100%" width="200%" height="300%">
          <feGaussianBlur stdDeviation="3.5" />
        </filter>
        <clipPath id={`${id}-clip`}>
          <rect data-clip />
        </clipPath>
      </defs>
      <rect
        data-dim
        width="100%"
        height="100%"
        className="spotlight-dim"
        opacity="0"
        mask={`url(#${id}-cutout)`}
      />
      <g
        data-light
        opacity="0"
        fill="none"
        clipPath={placement === "inside" ? `url(#${id}-clip)` : undefined}
      >
        <g mask={`url(#${id}-trail)`}>
          <g filter={`url(#${id}-blur)`}>
            <path data-ring className="spotlight-glow" strokeWidth="8" />
          </g>
          <path data-ring className="spotlight-core" strokeWidth="2" />
        </g>
        <g mask={`url(#${id}-head)`}>
          <g filter={`url(#${id}-blur)`}>
            <path data-ring className="spotlight-glow" strokeWidth="10" />
          </g>
          <path data-ring className="spotlight-head" strokeWidth="2.5" />
        </g>
      </g>
    </svg>
  );
}
