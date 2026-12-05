"use client";

import { useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { applyGrain, canvas, grainTile } from "@/lib/lamp-canvas";
import {
  type ControlBox,
  controlBox,
  SPOTLIGHT_REACH,
  type SpotlightPlacement,
  spotlightEndsOn,
  spotlightFrame,
  spotlightLight,
} from "@/lib/spotlight";

/** CSS px per light-field sample; the field is upscaled smoothly, which also softens it. */
const FIELD_STEP = 2;
/** How much the paper grain eats away from the light (0..1), as the hero lamp's light. */
const GRAIN = 0.3;

/**
 * The Spotlight (GLOSSARY.md): put it inside the control it points at. The hero lamp's light
 * hugs the control for a few seconds (`spotlightFrame`, `spotlightLight` in lib/spotlight.ts):
 * patches of it drift round, it swells and eases, and it carries the lamp's paper grain; the rest
 * of the page dims for the first two seconds. Drawn in fixed layers over everything, so it
 * changes no layout and takes no click. Pressing the control (or Enter / Space on it) ends it at
 * once, with no fade (`spotlightEndsOn`). Mount it again to run it again. Reduced motion: a still
 * ring (`data-spotlight-still` in tokens.css) while it lasts, no dim.
 */
export function Spotlight({ placement = "outside" }: { placement?: SpotlightPlacement }) {
  const anchor = useRef<HTMLSpanElement>(null);
  const [target, setTarget] = useState<HTMLElement | null>(null);
  const [reduced, setReduced] = useState<boolean | null>(null);
  const [ended, setEnded] = useState(false);

  useEffect(() => {
    setTarget(anchor.current?.parentElement ?? null);
    setReduced(window.matchMedia("(prefers-reduced-motion: reduce)").matches);
  }, []);

  // Captured, so it ends before the control's own handler changes anything.
  useEffect(() => {
    if (!target || ended) return;
    const end = (event: Event) => {
      const key = event instanceof KeyboardEvent ? event.key : undefined;
      if (spotlightEndsOn({ type: event.type, key })) setEnded(true);
    };
    target.addEventListener("pointerdown", end, true);
    target.addEventListener("keydown", end, true);
    return () => {
      target.removeEventListener("pointerdown", end, true);
      target.removeEventListener("keydown", end, true);
    };
  }, [target, ended]);

  useEffect(() => {
    if (!target || !reduced || ended) return;
    target.setAttribute("data-spotlight-still", placement);
    return () => target.removeAttribute("data-spotlight-still");
  }, [target, reduced, placement, ended]);

  return (
    <>
      <span ref={anchor} hidden />
      {target && reduced === false && !ended
        ? createPortal(<Glow target={target} placement={placement} />, document.body)
        : null}
    </>
  );
}

type Rgb = [number, number, number];

/** A token's colour as sRGB bytes, resolved by the canvas itself (so `oklch()` works). */
function tokenRgb(element: HTMLElement, name: string): Rgb {
  const probe = canvas(1, 1).getContext("2d", { willReadFrequently: true });
  if (!probe) return [255, 255, 255];
  // A colour the canvas cannot read leaves this white, never black.
  probe.fillStyle = "#fff";
  probe.fillStyle = getComputedStyle(element).getPropertyValue(name).trim() || "#fff";
  probe.fillRect(0, 0, 1, 1);
  const [r, g, b] = probe.getImageData(0, 0, 1, 1).data;
  return [r, g, b];
}

/** The light round one control and the dim over the rest of the page, redrawn every frame. */
function Glow({ target, placement }: { target: HTMLElement; placement: SpotlightPlacement }) {
  const light = useRef<HTMLCanvasElement>(null);
  const dim = useRef<HTMLDivElement>(null);
  const [done, setDone] = useState(false);

  useEffect(() => {
    const element = light.current;
    const shade = dim.current;
    const context = element?.getContext("2d");
    if (!element || !shade || !context) return;
    // Read once: a control's radius and the theme do not change while it is spotlit.
    const radius = Number.parseFloat(getComputedStyle(target).borderTopLeftRadius) || 0;
    const rim = tokenRgb(target, "--spotlight-rim");
    const halo = tokenRgb(target, "--spotlight-halo");
    const dpr = Math.min(2, window.devicePixelRatio || 1);
    const grain = context.createPattern(grainTile(), "repeat");
    // The light lives in the control plus a margin it fades out within; inside, in the control.
    const margin = placement === "outside" ? SPOTLIGHT_REACH : 0;
    const field = canvas(1, 1);
    const fieldContext = field.getContext("2d");
    // Made again only when the control's size changes, not every frame.
    let size = "";
    let image: ImageData | null = null;
    let shape = new Path2D();
    let start: number | null = null;
    let frame = 0;

    /** Fits the layers to the control; returns the canvas's top-left, on whole px (crisp). */
    const place = (box: ControlBox) => {
      const left = Math.floor(box.x - margin);
      const top = Math.floor(box.y - margin);
      // Whole px wide too, so one canvas px is one device px.
      const width = Math.ceil(box.x + box.width + margin) - left;
      const height = Math.ceil(box.y + box.height + margin) - top;
      const key = `${width}x${height}x${box.x - left}x${box.y - top}x${box.width}x${box.height}`;
      if (key !== size) {
        size = key;
        element.width = Math.round(width * dpr);
        element.height = Math.round(height * dpr);
        element.style.width = `${width}px`;
        element.style.height = `${height}px`;
        field.width = Math.ceil(width / FIELD_STEP) + 1;
        field.height = Math.ceil(height / FIELD_STEP) + 1;
        image = fieldContext?.createImageData(field.width, field.height) ?? null;
        // Outside: never over the control itself. Inside: never past it, onto a neighbour.
        shape = new Path2D();
        if (placement === "outside") shape.rect(0, 0, width, height);
        shape.roundRect(box.x - left, box.y - top, box.width, box.height, box.radius);
        shade.style.width = `${box.width}px`;
        shade.style.height = `${box.height}px`;
        shade.style.borderRadius = `${box.radius}px`;
      }
      element.style.transform = `translate(${left}px, ${top}px)`;
      shade.style.transform = `translate(${box.x}px, ${box.y}px)`;
      return { left, top };
    };

    const draw = (now: number) => {
      start ??= now;
      const at = spotlightFrame(now - start);
      if (at.done) {
        setDone(true);
        return;
      }
      const rect = target.getBoundingClientRect();
      // Hidden (the other copy of a rail link, a closed drawer): draw nothing, keep the clock.
      const visible = rect.width > 0 && rect.height > 0;
      shade.style.opacity = String(visible ? at.dim : 0);
      element.style.opacity = visible ? "1" : "0";
      if (visible && fieldContext) {
        const box = controlBox(rect, radius);
        const { left, top } = place(box);
        if (!image) return;
        image.data.fill(0);
        // The field, one sample per FIELD_STEP px, centred on its cell, in page px.
        for (let y = 0; y < field.height; y++) {
          const py = top + (y + 0.5) * FIELD_STEP;
          for (let x = 0; x < field.width; x++) {
            const sample = spotlightLight(left + (x + 0.5) * FIELD_STEP, py, box, placement, at);
            const alpha = Math.min(1, sample.rim + sample.halo);
            if (alpha <= 0) continue;
            // Rim and halo colours mixed by their share of the light here.
            const share = sample.rim / (sample.rim + sample.halo);
            const i = (y * field.width + x) * 4;
            image.data[i] = halo[0] + (rim[0] - halo[0]) * share;
            image.data[i + 1] = halo[1] + (rim[1] - halo[1]) * share;
            image.data[i + 2] = halo[2] + (rim[2] - halo[2]) * share;
            image.data[i + 3] = alpha * 255;
          }
        }
        fieldContext.putImageData(image, 0, 0);

        context.setTransform(1, 0, 0, 1, 0, 0);
        context.clearRect(0, 0, element.width, element.height);
        context.setTransform(dpr, 0, 0, dpr, 0, 0);
        context.save();
        context.clip(shape, "evenodd");
        context.imageSmoothingQuality = "high";
        context.drawImage(field, 0, 0, field.width * FIELD_STEP, field.height * FIELD_STEP);
        context.restore();
        context.setTransform(1, 0, 0, 1, 0, 0);
        applyGrain(context, grain, GRAIN, dpr);
      }
      frame = requestAnimationFrame(draw);
    };
    frame = requestAnimationFrame(draw);
    return () => cancelAnimationFrame(frame);
  }, [target, placement]);

  if (done) return null;
  return (
    <>
      <div ref={dim} aria-hidden className="spotlight-dim" />
      <canvas ref={light} aria-hidden className="spotlight-light" />
    </>
  );
}
