"use client";

import { useEffect, useRef } from "react";
import { LAMP_GRID, lampGridCells } from "./lamp-grid";
import { lightAt } from "./lamp-light";
import { type Lamp, type LampInput, lampTarget } from "./lamp-motion";
import {
  type Arrow,
  arrowLook,
  BAND_UNITS,
  CELL,
  type Direction,
  driftOffset,
  labelY,
  laserProfile,
  MAX_POPS,
  PERIOD,
  type Pop,
  planArrow,
  popLook,
  popX,
  spawnPop,
} from "./lamp-pops";

const CELLS = lampGridCells();
const STEP = LAMP_GRID.cell + LAMP_GRID.gap;
const GRID_WIDTH = LAMP_GRID.cols * STEP - LAMP_GRID.gap;
const GRID_HEIGHT = LAMP_GRID.rows * STEP - LAMP_GRID.gap;

/** How quickly the lamp catches up with its target (per second): slow, so the light lingers. */
const FOLLOW = 1.6;
/** CSS pixels per light-field sample; the field is upscaled smoothly, which also softens it. */
const FIELD_STEP = 4;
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
  /** Heat fills (index = level), the label colour and the font family, read from the tokens. */
  fills: string[];
  ink: string;
  font: string;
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
  const style = getComputedStyle(element);
  return {
    context,
    band: drawBand(element, dpr, BAND_UNITS * unit),
    glow: canvas(width / FIELD_STEP, height / FIELD_STEP),
    cells: canvas(width / FIELD_STEP, height / FIELD_STEP),
    light,
    grain: context.createPattern(tile, "repeat"),
    lightGrain: light.getContext("2d")?.createPattern(tile, "repeat") ?? null,
    fills: [0, 1, 2, 3, 4].map((level) => style.getPropertyValue(`--heat-${level}`).trim()),
    ink: style.getPropertyValue("--gray-12").trim() || "#fff",
    font: style.fontFamily,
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

/** Peak opacity of the laser and of its label: the label stays quiet. */
const LASER_ALPHA = 0.7;
const LABEL_ALPHA = 0.55;
const LABEL_PX = { min: 10, em: 0.75 } as const;

/** The label font size in CSS px: 0.75 mark units, never below 10px. */
function labelPx(unit: number) {
  return Math.max(LABEL_PX.min, LABEL_PX.em * unit);
}

/** The days that have popped up, with their arrows: drawn on top of the lit year, not masked by the light. */
function drawPops(layers: Layers, pops: Pop[], seconds: number) {
  const { context, width, height, dpr, unit, fills, font } = layers;
  context.setTransform(dpr, 0, 0, dpr, 0, 0);
  const px = labelPx(unit);
  context.font = `400 ${px}px ${font}`;
  context.textBaseline = "middle";
  context.textAlign = "center";
  for (const pop of pops) {
    const age = seconds - pop.born;
    const { scale, alpha } = popLook(age, pop.life);
    if (alpha <= 0) continue;
    const x = width / 2 + popX(pop, seconds) * unit;
    const y = height / 2 + pop.y * unit;
    const size = CELL * unit * scale;
    const fill = fills[pop.level];
    context.globalAlpha = alpha;
    context.fillStyle = fill;
    context.shadowColor = fill;
    context.shadowBlur = 0.9 * unit;
    context.beginPath();
    context.roundRect(
      x - size / 2,
      y - size / 2,
      size,
      size,
      (LAMP_GRID.radius * size) / LAMP_GRID.cell,
    );
    context.fill();
    context.shadowBlur = 0;
    if (pop.arrow) drawArrow(layers, pop.arrow, x, y, age, px);
  }
  context.globalAlpha = 1;
  context.shadowColor = "transparent";
  context.setTransform(1, 0, 0, 1, 0, 0);
}

const LASER_SLICES = 32;

/**
 * A laser between a label just outside the grid and a day: a head-less line
 * that grows from the label to the day and fades to nothing at both ends,
 * drawn as thin slices with a sine alpha profile. The label sits at the far end.
 */
function drawArrow(layers: Layers, arrow: Arrow, x: number, y: number, age: number, px: number) {
  const { context, unit, ink, fills, height } = layers;
  const { grow, label: labelAlpha, alpha } = arrowLook(age);
  if (alpha <= 0) return;
  const sign = arrow.direction === "up" ? -1 : 1;
  const labelCentre = height / 2 + labelY(arrow.direction) * unit;
  // The laser runs from just inside the label's edge to the day's edge.
  const from = labelCentre - sign * (px / 2 + 0.4 * unit);
  const to = y + sign * ((CELL / 2) * unit);
  const length = (to - from) * grow;
  const thickness = Math.max(1, 0.09 * unit);
  context.fillStyle = fills[4];
  for (let i = 0; i < LASER_SLICES; i++) {
    const t = (i + 0.5) / LASER_SLICES;
    const sliceAlpha = alpha * LASER_ALPHA * laserProfile(t);
    if (sliceAlpha <= 0.01) continue;
    context.globalAlpha = sliceAlpha;
    const y0 = from + length * (i / LASER_SLICES);
    context.fillRect(
      x - thickness / 2,
      Math.min(y0, y0 + length / LASER_SLICES),
      thickness,
      Math.abs(length / LASER_SLICES) + 0.5,
    );
  }
  if (labelAlpha > 0) {
    context.globalAlpha = labelAlpha * LABEL_ALPHA;
    context.fillStyle = ink;
    context.fillText(arrow.label, x, labelCentre);
  }
}

/** One frame: the band lit by the field and grained, then the (more lightly) grained glow added. */
function render(layers: Layers, lamp: Lamp, time: number, pops: Pop[]) {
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
  // Drifting left: the year twice (before and after), so the seam never shows.
  const left = (width * dpr - band.width) / 2 + driftOffset(time) * unit * dpr;
  const period = PERIOD * unit * dpr;
  const top = (height * dpr - band.height) / 2;
  for (const k of [0, 1]) context.drawImage(band, left + k * period, top);
  context.globalCompositeOperation = "destination-in";
  context.drawImage(cells, 0, 0, width * dpr, height * dpr);
  applyGrain(context, grain, GRAIN, dpr);
  // The light itself, added over the lit cells.
  context.globalCompositeOperation = "lighter";
  context.drawImage(light, 0, 0);
  context.globalCompositeOperation = "source-over";
  drawPops(layers, pops, time);
}

/** Label sizes in mark units, measured once per layout, so arrows can avoid collisions. */
function labelSpace(layers: Layers) {
  const { context, unit, width, height, font } = layers;
  const px = labelPx(unit);
  context.font = `400 ${px}px ${font}`;
  const widths = new Map<string, number>();
  for (const label of ["Template", "Pattern"]) {
    widths.set(label, context.measureText(label).width / unit);
  }
  return {
    halfWidth: width / unit / 2,
    halfHeight: height / unit / 2,
    labelWidth: (label: string) => (widths.get(label) ?? 4) + 1,
    labelHeight: px / unit + 0.4,
  };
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
    // Start from the real animated state (not the reduced-motion one), so the
    // first frame is exactly what the animation continues from.
    let current: Lamp = lampTarget({
      pointer: null,
      time: 0,
      scroll: 0,
      reducedMotion: reduced.matches,
    });
    let frame = 0;
    let last = 0;
    let onScreen = true;
    const start = performance.now();

    // Seconds of animation so far; stays put while paused or under reduced motion.
    let seconds = 0;
    // The days popping up on the drifting year (never under reduced motion).
    let pops: Pop[] = [];
    let nextPop = 0.6;
    let space = layers ? labelSpace(layers) : null;
    const draw = () => {
      if (layers) render(layers, current, seconds, pops);
    };
    const updatePops = () => {
      pops = pops.filter((pop) => seconds - pop.born < pop.life);
      if (!space || seconds < nextPop || pops.length >= MAX_POPS) return;
      nextPop = seconds + 0.5 + Math.random() * 0.9;
      const pop = spawnPop(seconds, Math.random);
      // Now and then a day shoots an arrow to a label; one at a time.
      const busy = pops.some((other) => other.arrow);
      if (!busy && Math.random() < 0.35) {
        const order = (["up", "down"] as Direction[]).sort(() => Math.random() - 0.5);
        pop.arrow = planArrow(popX(pop, seconds), pop.y, order, [], space);
      }
      pops.push(pop);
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
      updatePops();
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
        pops = [];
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
      space = layers ? labelSpace(layers) : null;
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
    // The first frame is on the canvas: reveal the light and the "L" together
    // (the mark root's `data-ready` drives the L). Nothing is shown before
    // this, so the hero never changes its look after it appears.
    element.dataset.ready = "";
    const root = element.closest<HTMLElement>("[data-lamp-root]");
    if (root) root.dataset.ready = "";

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
      <canvas ref={ref} className="lamp-canvas block size-full" />
    </div>
  );
}
