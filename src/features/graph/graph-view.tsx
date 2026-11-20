"use client";

import {
  forceCenter,
  forceCollide,
  forceLink,
  forceManyBody,
  forceSimulation,
  forceX,
  forceY,
  type SimulationLinkDatum,
  type SimulationNodeDatum,
} from "d3-force";
import { Pause, Play, RotateCcw, Share2 } from "lucide-react";
import { useRouter } from "next/navigation";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Button } from "@/components/ui/button";
import { EmptyState } from "@/components/ui/empty-state";
import { cn } from "@/lib/cn";
import { TINT, tintColor } from "@/lib/tints";
import type { EntityKind } from "@/lib/types";
import { type GraphData, type GraphNode, visibleAt } from "./build";

type SimNode = GraphNode & SimulationNodeDatum & { degree: number };
type SimEdge = SimulationLinkDatum<SimNode> & {
  implicit: boolean;
  time: number;
  source: SimNode;
  target: SimNode;
};

const KINDS: { kind: EntityKind; label: string }[] = [
  { kind: "topic", label: "Topics" },
  { kind: "template", label: "Templates" },
  { kind: "pattern", label: "Patterns" },
  { kind: "problem", label: "Problems" },
];

const radius = (node: SimNode) =>
  node.kind === "topic" ? 9 + Math.min(node.degree, 20) * 0.3 : node.kind === "problem" ? 4 : 5.5;

type Palette = Record<string, string>;

function readPalette(): Palette {
  const style = getComputedStyle(document.documentElement);
  const get = (name: string) => style.getPropertyValue(name).trim();
  const palette: Palette = {
    bg: get("--gray-1"),
    edge: get("--gray-7"),
    edgeImplicit: get("--gray-5"),
    node: get("--gray-9"),
    nodeStroke: get("--gray-1"),
    text: get("--gray-12"),
    textMuted: get("--gray-11"),
    accent: get("--accent-solid"),
  };
  // Topic tints: same lightness/chroma as everywhere else, hue per topic.
  palette.tintL = get("--tint-solid-l");
  palette.tintC = get("--tint-solid-c");
  return palette;
}

/** Draws the kind glyph: problem ●, template ■, pattern ◆, topic ● (large, hued). */
function drawNode(ctx: CanvasRenderingContext2D, node: SimNode, r: number) {
  const x = node.x ?? 0;
  const y = node.y ?? 0;
  ctx.beginPath();
  if (node.kind === "template") {
    const side = r * 1.7;
    ctx.roundRect(x - side / 2, y - side / 2, side, side, 2);
  } else if (node.kind === "pattern") {
    const d = r * 1.35;
    ctx.moveTo(x, y - d);
    ctx.lineTo(x + d, y);
    ctx.lineTo(x, y + d);
    ctx.lineTo(x - d, y);
    ctx.closePath();
  } else {
    ctx.arc(x, y, r, 0, Math.PI * 2);
  }
}

export function GraphView({ graph }: { graph: GraphData }) {
  const router = useRouter();
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const wrapRef = useRef<HTMLDivElement>(null);
  const [size, setSize] = useState({ width: 0, height: 0 });
  const [kinds, setKinds] = useState<Set<EntityKind>>(
    new Set(["topic", "template", "pattern", "problem"]),
  );
  const [hovered, setHovered] = useState<SimNode | null>(null);
  const [palette, setPalette] = useState<Palette | null>(null);
  const transform = useRef({ x: 0, y: 0, k: 1 });
  const [, forceRender] = useState(0);

  const times = useMemo(() => {
    const all = [...graph.nodes.map((node) => node.time), ...graph.edges.map((edge) => edge.time)];
    return { min: Math.min(...all), max: Math.max(...all) };
  }, [graph]);
  const [time, setTime] = useState(times.max);
  const [playing, setPlaying] = useState(false);

  // Layout once for the full graph, so the replay grows in place.
  const { nodes, edges, byKey } = useMemo(() => {
    const simNodes: SimNode[] = graph.nodes.map((node) => ({ ...node, degree: 0 }));
    const index = new Map(simNodes.map((node) => [node.key, node]));
    const simEdges = graph.edges.map((edge) => ({
      source: index.get(edge.source) as SimNode,
      target: index.get(edge.target) as SimNode,
      implicit: edge.implicit,
      time: edge.time,
    }));
    for (const edge of simEdges) {
      edge.source.degree++;
      edge.target.degree++;
    }
    const simulation = forceSimulation<SimNode>(simNodes)
      .force(
        "link",
        forceLink<SimNode, SimEdge>(simEdges as SimEdge[])
          .distance((edge) => (edge.implicit ? 70 : 50))
          .strength((edge) => (edge.implicit ? 0.15 : 0.5)),
      )
      .force(
        "charge",
        forceManyBody<SimNode>().strength((node) => (node.kind === "topic" ? -260 : -70)),
      )
      .force(
        "collide",
        forceCollide<SimNode>((node) => radius(node) + 4),
      )
      .force("x", forceX(0).strength(0.04))
      .force("y", forceY(0).strength(0.04))
      .force("center", forceCenter(0, 0))
      .stop();
    for (let tick = 0; tick < 320; tick++) simulation.tick();
    return { nodes: simNodes, edges: simEdges as SimEdge[], byKey: index };
  }, [graph]);

  const neighbors = useMemo(() => {
    const map = new Map<string, Set<string>>();
    for (const edge of edges) {
      if (!map.has(edge.source.key)) map.set(edge.source.key, new Set());
      if (!map.has(edge.target.key)) map.set(edge.target.key, new Set());
      map.get(edge.source.key)?.add(edge.target.key);
      map.get(edge.target.key)?.add(edge.source.key);
    }
    return map;
  }, [edges]);

  const visible = useMemo(() => visibleAt(graph, time), [graph, time]);
  const isShown = useCallback(
    (node: SimNode) => kinds.has(node.kind) && visible.nodes.has(node.key),
    [kinds, visible],
  );

  // Fit the layout into the canvas.
  const fit = useCallback(() => {
    if (!size.width || !nodes.length) return;
    const xs = nodes.map((node) => node.x ?? 0);
    const ys = nodes.map((node) => node.y ?? 0);
    const [minX, maxX, minY, maxY] = [
      Math.min(...xs),
      Math.max(...xs),
      Math.min(...ys),
      Math.max(...ys),
    ];
    const k = Math.min(size.width / (maxX - minX + 120), size.height / (maxY - minY + 120), 2);
    transform.current = {
      k,
      x: size.width / 2 - ((minX + maxX) / 2) * k,
      y: size.height / 2 - ((minY + maxY) / 2) * k,
    };
    forceRender((value) => value + 1);
  }, [nodes, size]);

  useEffect(() => fit(), [fit]);

  // Size + theme tracking.
  useEffect(() => {
    const wrap = wrapRef.current;
    if (!wrap) return;
    const observer = new ResizeObserver(([entry]) =>
      setSize({ width: entry.contentRect.width, height: entry.contentRect.height }),
    );
    observer.observe(wrap);
    setPalette(readPalette());
    const themeObserver = new MutationObserver(() => setPalette(readPalette()));
    themeObserver.observe(document.documentElement, {
      attributes: true,
      attributeFilter: ["class"],
    });
    return () => {
      observer.disconnect();
      themeObserver.disconnect();
    };
  }, []);

  // Draw.
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas || !palette || !size.width) return;
    const dpr = window.devicePixelRatio || 1;
    canvas.width = size.width * dpr;
    canvas.height = size.height * dpr;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;
    const { x, y, k } = transform.current;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, size.width, size.height);
    ctx.setTransform(dpr * k, 0, 0, dpr * k, dpr * x, dpr * y);

    const focus = hovered ? (neighbors.get(hovered.key) ?? new Set<string>()) : null;
    const lit = (key: string) => !focus || key === hovered?.key || focus.has(key);

    for (const edge of visible.edges) {
      const source = byKey.get(edge.source) as SimNode;
      const target = byKey.get(edge.target) as SimNode;
      if (!isShown(source) || !isShown(target)) continue;
      const active = hovered && (source.key === hovered.key || target.key === hovered.key);
      ctx.globalAlpha = focus && !active ? 0.12 : 1;
      ctx.strokeStyle = active
        ? palette.accent
        : edge.implicit
          ? palette.edgeImplicit
          : palette.edge;
      ctx.lineWidth = (active ? 1.5 : 1) / k;
      ctx.setLineDash(edge.implicit ? [3 / k, 3 / k] : []);
      ctx.beginPath();
      ctx.moveTo(source.x ?? 0, source.y ?? 0);
      ctx.lineTo(target.x ?? 0, target.y ?? 0);
      ctx.stroke();
    }
    ctx.setLineDash([]);

    for (const node of nodes) {
      if (!isShown(node)) continue;
      const r = radius(node);
      ctx.globalAlpha = lit(node.key) ? 1 : 0.15;
      drawNode(ctx, node, r);
      ctx.fillStyle =
        node.hue === null ? palette.node : `oklch(${palette.tintL} ${palette.tintC} ${node.hue})`;
      ctx.fill();
      ctx.lineWidth = 1.5 / k;
      ctx.strokeStyle = node.key === hovered?.key ? palette.accent : palette.nodeStroke;
      ctx.stroke();
    }

    // Labels: topics always; hovered node and its neighbours; everything when zoomed in.
    ctx.textBaseline = "middle";
    for (const node of nodes) {
      if (!isShown(node)) continue;
      const showLabel =
        node.kind === "topic" ||
        node.key === hovered?.key ||
        (focus?.has(node.key) ?? false) ||
        k > 1.6;
      if (!showLabel || !lit(node.key)) continue;
      ctx.globalAlpha = 1;
      const fontSize = (node.kind === "topic" ? 12 : 11) / Math.max(k, 0.6);
      ctx.font = `${node.kind === "topic" ? 600 : 400} ${fontSize}px ${getComputedStyle(document.body).fontFamily}`;
      ctx.fillStyle =
        node.kind === "topic" || node.key === hovered?.key ? palette.text : palette.textMuted;
      ctx.fillText(node.title, (node.x ?? 0) + radius(node) + 4 / k, node.y ?? 0);
    }
    ctx.globalAlpha = 1;
  });

  // Replay animation.
  useEffect(() => {
    if (!playing) return;
    let frame = 0;
    const duration = 8000;
    const startTime = performance.now();
    const step = (now: number) => {
      const progress = Math.min((now - startTime) / duration, 1);
      setTime(times.min + (times.max - times.min) * progress);
      if (progress < 1) frame = requestAnimationFrame(step);
      else setPlaying(false);
    };
    setTime(times.min);
    frame = requestAnimationFrame(step);
    return () => cancelAnimationFrame(frame);
  }, [playing, times]);

  const toWorld = (event: React.MouseEvent | React.WheelEvent) => {
    const rect = canvasRef.current?.getBoundingClientRect();
    const { x, y, k } = transform.current;
    const sx = event.clientX - (rect?.left ?? 0);
    const sy = event.clientY - (rect?.top ?? 0);
    return { sx, sy, wx: (sx - x) / k, wy: (sy - y) / k };
  };

  const hit = (wx: number, wy: number) => {
    let best: SimNode | null = null;
    let bestDistance = Number.POSITIVE_INFINITY;
    for (const node of nodes) {
      if (!isShown(node)) continue;
      const distance = Math.hypot((node.x ?? 0) - wx, (node.y ?? 0) - wy);
      const reach = radius(node) + 6 / transform.current.k;
      if (distance < reach && distance < bestDistance) {
        best = node;
        bestDistance = distance;
      }
    }
    return best;
  };

  const drag = useRef<{ sx: number; sy: number; x: number; y: number; moved: boolean } | null>(
    null,
  );

  if (!graph.nodes.length) {
    return (
      <EmptyState
        icon={Share2}
        title="Nothing to graph yet"
        description="Templates, patterns and logged problems appear here once you add them."
      />
    );
  }

  const counts = Object.fromEntries(
    KINDS.map(({ kind }) => [
      kind,
      nodes.filter((node) => node.kind === kind && visible.nodes.has(node.key)).length,
    ]),
  ) as Record<EntityKind, number>;

  return (
    <div className="flex h-dvh flex-col">
      <div className="flex flex-wrap items-center justify-between gap-3 border-gray-6 border-b px-4 py-4">
        <h1 className="font-semibold text-20 tracking-tight">Graph</h1>
        {/* biome-ignore lint/a11y/useSemanticElements: toggle-button group, not a form fieldset */}
        <div className="flex flex-wrap items-center gap-1" role="group" aria-label="Show kinds">
          {KINDS.map(({ kind, label }) => {
            const on = kinds.has(kind);
            return (
              <button
                key={kind}
                type="button"
                aria-pressed={on}
                onClick={() =>
                  setKinds((current) => {
                    const next = new Set(current);
                    if (next.has(kind)) next.delete(kind);
                    else next.add(kind);
                    return next;
                  })
                }
                className={cn(
                  "flex h-8 items-center gap-2 rounded-control border px-3 text-13 transition-colors duration-150 ease-out",
                  on
                    ? "border-gray-7 bg-gray-3 text-gray-12"
                    : "border-gray-6 text-gray-10 hover:text-gray-12",
                )}
              >
                <Glyph kind={kind} />
                {label}
                <span className="text-12 text-gray-11 tabular-nums">{counts[kind]}</span>
              </button>
            );
          })}
          <Button
            variant="ghost"
            onClick={() => {
              setPlaying(false);
              setTime(times.max);
              setKinds(new Set(["topic", "template", "pattern", "problem"]));
              setHovered(null);
              fit();
            }}
          >
            <RotateCcw strokeWidth={1.5} />
            Reset view
          </Button>
        </div>
      </div>

      <div ref={wrapRef} className="relative min-h-0 flex-1 bg-gray-1">
        <canvas
          ref={canvasRef}
          className={cn("absolute inset-0 size-full", hovered ? "cursor-pointer" : "cursor-grab")}
          aria-label="Knowledge graph. Use the list below for keyboard access."
          onMouseDown={(event) => {
            drag.current = {
              sx: event.clientX,
              sy: event.clientY,
              x: transform.current.x,
              y: transform.current.y,
              moved: false,
            };
          }}
          onMouseMove={(event) => {
            if (drag.current && event.buttons === 1) {
              const dx = event.clientX - drag.current.sx;
              const dy = event.clientY - drag.current.sy;
              if (Math.abs(dx) + Math.abs(dy) > 3) drag.current.moved = true;
              transform.current = {
                ...transform.current,
                x: drag.current.x + dx,
                y: drag.current.y + dy,
              };
              forceRender((value) => value + 1);
              return;
            }
            const { wx, wy } = toWorld(event);
            const node = hit(wx, wy);
            if (node?.key !== hovered?.key) setHovered(node);
          }}
          onMouseUp={(event) => {
            const wasDrag = drag.current?.moved;
            drag.current = null;
            if (wasDrag) return;
            const { wx, wy } = toWorld(event);
            const node = hit(wx, wy);
            if (node) router.push(node.href);
          }}
          onMouseLeave={() => {
            drag.current = null;
            setHovered(null);
          }}
          onWheel={(event) => {
            const { sx, sy } = toWorld(event);
            const { x, y, k } = transform.current;
            const nextK = Math.min(4, Math.max(0.2, k * Math.exp(-event.deltaY * 0.0015)));
            transform.current = {
              k: nextK,
              x: sx - ((sx - x) / k) * nextK,
              y: sy - ((sy - y) / k) * nextK,
            };
            forceRender((value) => value + 1);
          }}
        />
        {hovered ? (
          <div className="pointer-events-none absolute top-3 left-3 flex animate-fade-in items-center gap-2 rounded-control bg-gray-12 px-2 py-1 text-12 text-gray-1">
            <span className="capitalize opacity-70">{hovered.kind}</span>
            <span className="font-medium">{hovered.title}</span>
            <span className="opacity-70">· {neighbors.get(hovered.key)?.size ?? 0} links</span>
          </div>
        ) : null}
        <ul className="sr-only">
          {nodes
            .filter((node) => isShown(node))
            .map((node) => (
              <li key={node.key}>
                <a href={node.href}>
                  {node.kind}: {node.title}
                </a>
              </li>
            ))}
        </ul>
      </div>

      <div className="flex items-center gap-3 border-gray-6 border-t px-4 py-3">
        <Button
          variant="secondary"
          size="icon"
          aria-label={playing ? "Pause replay" : "Replay growth"}
          onClick={() => setPlaying((value) => !value)}
        >
          {playing ? <Pause strokeWidth={1.5} /> : <Play strokeWidth={1.5} />}
        </Button>
        <input
          type="range"
          aria-label="Time"
          min={times.min}
          max={times.max}
          step={Math.max(1, (times.max - times.min) / 500)}
          value={time}
          onChange={(event) => {
            setPlaying(false);
            setTime(Number(event.target.value));
          }}
          className="h-1 flex-1 accent-accent"
        />
        <span className="w-col-sm text-right text-12 text-gray-11 tabular-nums">
          {new Date(time).toLocaleDateString("en-GB", {
            day: "2-digit",
            month: "short",
            year: "numeric",
          })}
        </span>
      </div>
    </div>
  );
}

function Glyph({ kind }: { kind: EntityKind }) {
  return (
    <svg viewBox="0 0 12 12" className="size-3" aria-hidden="true">
      {kind === "topic" ? <circle cx={6} cy={6} r={5} fill={tintColor(TINT.violet)} /> : null}
      {kind === "problem" ? <circle cx={6} cy={6} r={3.5} fill="var(--gray-9)" /> : null}
      {kind === "template" ? (
        <rect x={2} y={2} width={8} height={8} rx={1.5} fill="var(--gray-9)" />
      ) : null}
      {kind === "pattern" ? <path d="M6 1 L11 6 L6 11 L1 6 Z" fill="var(--gray-9)" /> : null}
    </svg>
  );
}
