"use client";

import { useEffect, useId, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { roundedRect, spotlightFrame } from "@/lib/spotlight";

/** How far outside the control the light runs. */
const GAP = 4;
/** The tail is drawn as this many stacked dashes, longest faintest, so it fades smoothly. */
const TAIL_LAYERS = 12;
const TAIL_LAYER_OPACITY = 0.16;

/**
 * The Spotlight (GLOSSARY.md): put it inside the control it points at. A comet of light runs
 * ~3 laps around the outside of the control's rounded rectangle and fades, with the rest of the
 * page dimmed for the first second. Drawn in a fixed overlay over everything, so it changes no
 * layout and takes no click. Mount it again to run it again. Reduced motion: a still ring
 * (`data-spotlight-still` in tokens.css) for as long as it is mounted, no dim.
 */
export function Spotlight() {
  const anchor = useRef<HTMLSpanElement>(null);
  const [target, setTarget] = useState<HTMLElement | null>(null);
  const [reduced, setReduced] = useState<boolean | null>(null);

  useEffect(() => {
    setTarget(anchor.current?.parentElement ?? null);
    setReduced(window.matchMedia("(prefers-reduced-motion: reduce)").matches);
  }, []);

  useEffect(() => {
    if (!target || !reduced) return;
    target.setAttribute("data-spotlight-still", "");
    return () => target.removeAttribute("data-spotlight-still");
  }, [target, reduced]);

  return (
    <>
      <span ref={anchor} hidden />
      {target && reduced === false ? createPortal(<Comet target={target} />, document.body) : null}
    </>
  );
}

/** The moving light and the dim layer, redrawn every frame from the control's current box. */
function Comet({ target }: { target: HTMLElement }) {
  const id = useId().replace(/[^a-zA-Z0-9]/g, "");
  const svg = useRef<SVGSVGElement>(null);
  const [done, setDone] = useState(false);

  useEffect(() => {
    const root = svg.current;
    if (!root) return;
    const paths = Array.from(root.querySelectorAll<SVGPathElement>("[data-ring]"));
    const cutout = root.querySelector<SVGRectElement>("[data-cutout]");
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
      const ring = roundedRect(box, radius, GAP);
      const head = at.laps * ring.length;
      for (const path of paths) {
        const share = Number(path.dataset.ring);
        // A dash of `share` of the tail, ending at the head; the pattern repeats once per lap,
        // so a dash across the path's start wraps round.
        const dash = Math.min(share * at.tail * ring.length, ring.length);
        path.setAttribute("d", ring.d);
        path.setAttribute("stroke-dasharray", `${dash} ${ring.length - dash}`);
        path.setAttribute("stroke-dashoffset", String(dash - head));
      }
      cutout?.setAttribute("x", String(ring.box.x));
      cutout?.setAttribute("y", String(ring.box.y));
      cutout?.setAttribute("width", String(ring.box.width));
      cutout?.setAttribute("height", String(ring.box.height));
      cutout?.setAttribute("rx", String(ring.box.radius));
      dim?.setAttribute("opacity", String(visible ? at.dim : 0));
      light?.setAttribute("opacity", String(visible ? at.opacity : 0));
      frame = requestAnimationFrame(draw);
    };
    frame = requestAnimationFrame(draw);
    return () => cancelAnimationFrame(frame);
  }, [target]);

  if (done) return null;
  const tail = Array.from({ length: TAIL_LAYERS }, (_, i) => (i + 1) / TAIL_LAYERS);
  return (
    <svg ref={svg} aria-hidden className="spotlight-overlay">
      <defs>
        <mask id={`${id}-cutout`}>
          <rect width="100%" height="100%" fill="white" />
          <rect data-cutout fill="black" />
        </mask>
        <filter id={`${id}-glow`} x="-50%" y="-50%" width="200%" height="200%">
          <feGaussianBlur stdDeviation="4" />
        </filter>
      </defs>
      <rect
        data-dim
        width="100%"
        height="100%"
        className="spotlight-dim"
        opacity="0"
        mask={`url(#${id}-cutout)`}
      />
      <g data-light opacity="0" fill="none">
        <g filter={`url(#${id}-glow)`}>
          <path data-ring="0.6" className="spotlight-glow" strokeWidth="7" />
        </g>
        {tail.map((share) => (
          <path
            key={share}
            data-ring={share}
            className="spotlight-tail"
            strokeWidth="2"
            opacity={TAIL_LAYER_OPACITY}
          />
        ))}
        <path data-ring="0.3" className="spotlight-core" strokeWidth="2.5" opacity="0.6" />
        <path data-ring="0.12" className="spotlight-head" strokeWidth="3" strokeLinecap="round" />
      </g>
    </svg>
  );
}
