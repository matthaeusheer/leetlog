"use client";

import { useEffect, useRef } from "react";
import { LAMP_GRID, lampGridCells } from "./lamp-grid";
import { lightAt } from "./lamp-light";
import { type Lamp, type LampInput, lampTarget } from "./lamp-motion";

const CELLS = lampGridCells();
const STEP = LAMP_GRID.cell + LAMP_GRID.gap;
const GRID_WIDTH = LAMP_GRID.cols * STEP - LAMP_GRID.gap;
const GRID_HEIGHT = LAMP_GRID.rows * STEP - LAMP_GRID.gap;

/** How quickly the lamp catches up with its target (per second): slow, so the light lingers. */
const FOLLOW = 1.6;
/** CSS pixels per light-field sample; the field is upscaled smoothly, which also softens it. */
const FIELD_STEP = 4;
/** The heatmap year's width in mark units (736px, ≈ the dashboard's cells, at the hero's 320px mark). */
const BAND_UNITS = 46;
/** How much the paper grain eats away (0..1): of the lit heatmap, and of the light. */
const GRAIN = 0.38;
const LIGHT_GRAIN = 0.3;
/** The mark's SVG viewBox width, in mark units. */
const MARK_UNITS = 20;

type Layers = {
  context: CanvasRenderingContext2D;
  /** The heatmap year, drawn once at device resolution. */
  band: HTMLCanvasElement;
  /** Light fields at FIELD_STEP resolution: white glow, and cell visibility. */
  glow: HTMLCanvasElement;
  cells: HTMLCanvasElement;
  /** The glow at device resolution, grained on its own before it's added. */
  light: HTMLCanvasElement;
  grain: CanvasPattern | null;
  lightGrain: CanvasPattern | null;
  width: number;
  height: number;
  dpr: number;
  /** One mark unit in CSS pixels. */
  unit: number;
};

function canvas(width: number, height: number) {
  const element = document.createElement("canvas");
  element.width = Math.max(1, Math.round(width));
  element.height = Math.max(1, Math.round(height));
  return element;
}

/** The heatmap year, read from the same heat tokens as the dashboard. */
function drawBand(source: HTMLElement, dpr: number, bandWidth: number) {
  const style = getComputedStyle(source);
  const fills = [0, 1, 2, 3, 4].map((level) => style.getPropertyValue(`--heat-${level}`).trim());
  const scale = (bandWidth / GRID_WIDTH) * dpr;
  const band = canvas(GRID_WIDTH * scale, GRID_HEIGHT * scale);
  const context = band.getContext("2d");
  if (!context) return band;
  context.scale(scale, scale);
  const lit = new Map(CELLS.map((cell) => [`${cell.col}-${cell.row}`, cell.level]));
  for (let col = 0; col < LAMP_GRID.cols; col++) {
    for (let row = 0; row < LAMP_GRID.rows; row++) {
      context.fillStyle = fills[lit.get(`${col}-${row}`) ?? 0];
      context.beginPath();
      context.roundRect(col * STEP, row * STEP, LAMP_GRID.cell, LAMP_GRID.cell, LAMP_GRID.radius);
      context.fill();
    }
  }
  return band;
}

/** Fine static noise: random alpha per device pixel, like paper grain. */
function grainTile() {
  const tile = canvas(128, 128);
  const tileContext = tile.getContext("2d");
  if (!tileContext) return tile;
  const image = tileContext.createImageData(128, 128);
  for (let i = 0; i < image.data.length; i += 4) image.data[i + 3] = Math.random() * 255;
  tileContext.putImageData(image, 0, 0);
  return tile;
}

function setup(element: HTMLCanvasElement): Layers | null {
  const context = element.getContext("2d");
  // canvas → box → the mark it is centred on.
  const mark = element.parentElement?.parentElement;
  if (!context || !mark) return null;
  const dpr = Math.min(2, window.devicePixelRatio || 1);
  const { width, height } = element.getBoundingClientRect();
  element.width = Math.round(width * dpr);
  element.height = Math.round(height * dpr);
  const unit = mark.getBoundingClientRect().width / MARK_UNITS;
  const light = canvas(element.width, element.height);
  const tile = grainTile();
  return {
    context,
    band: drawBand(element, dpr, BAND_UNITS * unit),
    glow: canvas(width / FIELD_STEP, height / FIELD_STEP),
    cells: canvas(width / FIELD_STEP, height / FIELD_STEP),
    light,
    grain: context.createPattern(tile, "repeat"),
    lightGrain: light.getContext("2d")?.createPattern(tile, "repeat") ?? null,
    width,
    height,
    dpr,
    unit,
  };
}

/** 0 at the box's edge, easing to 1 a fifth of the way in (t is 0..1 across the box). */
function edgeFade(t: number) {
  const e = Math.min(1, Math.min(t, 1 - t) / 0.2);
  return e * e * (3 - 2 * e);
}

/** Eat a little random alpha out of whatever a context has drawn. */
function applyGrain(
  context: CanvasRenderingContext2D,
  pattern: CanvasPattern | null,
  amount: number,
  dpr: number,
) {
  if (!pattern) return;
  context.globalCompositeOperation = "destination-out";
  // One grain dot per device pixel: coarser on 1x screens, so lighter there.
  context.globalAlpha = amount * (dpr >= 2 ? 1 : 0.6);
  context.fillStyle = pattern;
  context.fillRect(0, 0, context.canvas.width, context.canvas.height);
  context.globalCompositeOperation = "source-over";
  context.globalAlpha = 1;
}

/** One frame: the band lit by the field and grained, then the (more lightly) grained glow added. */
function render(layers: Layers, lamp: Lamp, time: number) {
  const { context, band, glow, cells, light, grain, lightGrain, width, height, dpr, unit } = layers;
  const glowContext = glow.getContext("2d");
  const cellContext = cells.getContext("2d");
  const lightContext = light.getContext("2d");
  if (!glowContext || !cellContext || !lightContext) return;

  const glowImage = glowContext.createImageData(glow.width, glow.height);
  const cellImage = cellContext.createImageData(cells.width, cells.height);
  const dx = lamp.x - 0.5;
  const dy = lamp.y - 0.5;
  for (let y = 0; y < glow.height; y++) {
    const py = ((y + 0.5) * FIELD_STEP - height / 2) / unit;
    const fadeY = edgeFade((y + 0.5) / glow.height);
    for (let x = 0; x < glow.width; x++) {
      const px = ((x + 0.5) * FIELD_STEP - width / 2) / unit;
      const light = lightAt(px, py, dx, dy, lamp.intensity, time);
      // Whatever light is left at the box's edges fades out, so the box never shows.
      const fade = fadeY * edgeFade((x + 0.5) / glow.width);
      const i = (y * glow.width + x) * 4;
      glowImage.data[i] = glowImage.data[i + 1] = glowImage.data[i + 2] = 255;
      glowImage.data[i + 3] = light.glow * fade * 255;
      cellImage.data[i] = cellImage.data[i + 1] = cellImage.data[i + 2] = 255;
      cellImage.data[i + 3] = light.cells * fade * 255;
    }
  }
  glowContext.putImageData(glowImage, 0, 0);
  cellContext.putImageData(cellImage, 0, 0);

  // The light at full resolution, with its own, lighter grain.
  lightContext.clearRect(0, 0, light.width, light.height);
  lightContext.imageSmoothingQuality = "high";
  lightContext.drawImage(glow, 0, 0, light.width, light.height);
  applyGrain(lightContext, lightGrain, LIGHT_GRAIN, dpr);

  context.setTransform(1, 0, 0, 1, 0, 0);
  context.globalCompositeOperation = "source-over";
  context.globalAlpha = 1;
  context.clearRect(0, 0, width * dpr, height * dpr);
  context.imageSmoothingQuality = "high";
  // The year, only where the light reaches it, with the paper grain.
  context.drawImage(band, (width * dpr - band.width) / 2, (height * dpr - band.height) / 2);
  context.globalCompositeOperation = "destination-in";
  context.drawImage(cells, 0, 0, width * dpr, height * dpr);
  applyGrain(context, grain, GRAIN, dpr);
  // The light itself, added over the lit cells.
  context.globalCompositeOperation = "lighter";
  context.drawImage(light, 0, 0);
  context.globalCompositeOperation = "source-over";
}

/**
 * The light behind the hero's "L", drawn on a canvas (see docs/design.md,
 * Marketing surface): a halo-lit sign whose light hugs the L's outline,
 * spilling toward the pointer, over one pre-filled GitHub-style year that the
 * same light reveals, with paper grain in the lit area. Patches of light
 * shimmer around the mark on their own; only the pointer shifts the light. A fixed box centred
 * on its positioned parent (the mark), with light and heatmap scaled to the
 * mark's size; the pointer and scroll are measured against the enclosing
 * <section> (the hero) or <main> (the login page).
 *
 * The lamp follows `lampTarget` and eases toward it every frame. The loop
 * runs only while the hero is on screen and the tab is visible; under reduced
 * motion it draws one still frame.
 */
export function HeatmapLamp() {
  const ref = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const element = ref.current;
    if (!element) return;
    // The stage the pointer and scroll are measured against: the hero, or the login page's main.
    const hero = element.closest("section, main") ?? element;

    const reduced = window.matchMedia("(prefers-reduced-motion: reduce)");
    const canHover = window.matchMedia("(hover: hover) and (pointer: fine)");
    let layers = setup(element);
    let pointer: LampInput["pointer"] = null;
    let current: Lamp = lampTarget({ pointer: null, time: 0, scroll: 0, reducedMotion: true });
    let frame = 0;
    let last = 0;
    let onScreen = true;
    const start = performance.now();

    // Seconds of animation so far; stays put while paused or under reduced motion.
    let seconds = 0;
    const draw = () => {
      if (layers) render(layers, current, seconds);
    };

    const input = (now: number): LampInput => {
      const rect = hero.getBoundingClientRect();
      return {
        pointer,
        time: (now - start) / 1000,
        scroll: rect.height ? Math.max(0, Math.min(1, -rect.top / rect.height)) : 0,
        reducedMotion: reduced.matches,
      };
    };

    const tick = (now: number) => {
      seconds = (now - start) / 1000;
      const target = lampTarget(input(now));
      const dt = last ? Math.min(0.1, (now - last) / 1000) : 0;
      last = now;
      const k = 1 - Math.exp(-FOLLOW * dt);
      current = {
        x: current.x + (target.x - current.x) * k,
        y: current.y + (target.y - current.y) * k,
        intensity: current.intensity + (target.intensity - current.intensity) * k,
      };
      draw();
      frame = requestAnimationFrame(tick);
    };

    const stop = () => {
      cancelAnimationFrame(frame);
      frame = 0;
      last = 0;
    };
    const sync = () => {
      const run = onScreen && !document.hidden && !reduced.matches;
      if (run && !frame) frame = requestAnimationFrame(tick);
      if (!run) {
        stop();
        if (reduced.matches) {
          current = lampTarget(input(performance.now()));
          draw();
        }
      }
    };

    const onPointerMove = (event: PointerEvent) => {
      if (event.pointerType !== "mouse" || !canHover.matches) return;
      const rect = hero.getBoundingClientRect();
      const x = (event.clientX - rect.left) / rect.width;
      const y = (event.clientY - rect.top) / rect.height;
      // Outside the hero there is no pointer to lean toward.
      pointer = x >= 0 && x <= 1 && y >= 0 && y <= 1 ? { x, y } : null;
    };
    const onPointerLeave = () => {
      pointer = null;
    };
    const onResize = () => {
      layers = setup(element);
      draw();
    };

    const observer = new IntersectionObserver(([entry]) => {
      onScreen = entry.isIntersecting;
      sync();
    });
    observer.observe(hero);
    window.addEventListener("pointermove", onPointerMove, { passive: true });
    window.addEventListener("resize", onResize);
    document.documentElement.addEventListener("pointerleave", onPointerLeave);
    document.addEventListener("visibilitychange", sync);
    reduced.addEventListener("change", sync);
    draw();
    sync();

    return () => {
      stop();
      observer.disconnect();
      window.removeEventListener("pointermove", onPointerMove);
      window.removeEventListener("resize", onResize);
      document.documentElement.removeEventListener("pointerleave", onPointerLeave);
      document.removeEventListener("visibilitychange", sync);
      reduced.removeEventListener("change", sync);
    };
  }, []);

  return (
    <div
      aria-hidden="true"
      className="-z-10 -translate-x-1/2 -translate-y-1/2 pointer-events-none absolute top-1/2 left-1/2 h-lamp-height w-lamp-width"
    >
      <canvas ref={ref} className="block size-full" />
    </div>
  );
}
