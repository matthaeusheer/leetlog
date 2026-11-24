"use client";

import {
  forceCollide,
  forceLink,
  forceManyBody,
  forceSimulation,
  forceX,
  forceY,
  type SimulationLinkDatum,
  type SimulationNodeDatum,
} from "d3-force";
import { Pause, Play, RotateCcw } from "lucide-react";
import { useRouter } from "next/navigation";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { ListPageHeader } from "@/components/shell/page-header";
import { Button } from "@/components/ui/button";
import {
  EMPTY_KNOWLEDGE_FILTERS,
  isFiltering,
  KnowledgeFilterBar,
  type KnowledgeFilters,
} from "@/features/knowledge/knowledge-filter-bar";
import { cn } from "@/lib/cn";
import { fuzzyScoreFields } from "@/lib/fuzzy";
import type { EntityKind } from "@/lib/types";
import { type GraphData, type GraphNode, visibleAt } from "./build";
import { useGraphPrefetch } from "./prefetch";
import {
  fit as fitView,
  type Point,
  pinch,
  RING,
  TOPIC_LABEL_PX,
  type TopicLabel,
  type Transform,
  topicFontSize,
  topicLabelAnchor,
  zoomAt,
} from "./viewport";

/**
 * The knowledge graph as a color wheel: topics sit on a ring at their hue
 * angle order, everything else clusters inside the ring next to its topic
 * and takes the topic's color. Lines are only explicit links.
 */

type SimNode = GraphNode & SimulationNodeDatum & { homeX: number; homeY: number; degree: number };
type SimEdge = SimulationLinkDatum<SimNode> & { source: SimNode; target: SimNode; time: number };

const KINDS: { kind: EntityKind; label: string }[] = [
  { kind: "topic", label: "Topics" },
  { kind: "template", label: "Templates" },
  { kind: "pattern", label: "Patterns" },
  { kind: "problem", label: "Problems" },
];

function radius(node: SimNode) {
  switch (node.kind) {
    case "topic":
      return 7 + Math.sqrt(node.problemCount ?? 0) * 1.6;
    case "template":
      return 6;
    case "pattern":
      return 5;
    default:
      return 3.5;
  }
}

type Palette = {
  bg: string;
  ring: string;
  edge: string;
  neutral: string;
  text: string;
  muted: string;
  l: string;
  c: string;
};

function readPalette(): Palette {
  const style = getComputedStyle(document.documentElement);
  const get = (name: string) => style.getPropertyValue(name).trim();
  return {
    bg: get("--gray-1"),
    ring: get("--gray-4"),
    edge: get("--gray-8"),
    neutral: get("--gray-10"),
    text: get("--gray-12"),
    muted: get("--gray-11"),
    l: get("--tint-solid-l"),
    c: get("--tint-solid-c"),
  };
}

function colorOf(node: GraphNode, palette: Palette) {
  return node.hue === null ? palette.neutral : `oklch(${palette.l} ${palette.c} ${node.hue})`;
}

function shape(ctx: CanvasRenderingContext2D, node: SimNode, r: number) {
  const x = node.x ?? 0;
  const y = node.y ?? 0;
  ctx.beginPath();
  if (node.kind === "template") {
    ctx.roundRect(x - r, y - r, r * 2, r * 2, 2);
  } else if (node.kind === "pattern") {
    const d = r * 1.3;
    ctx.moveTo(x, y - d);
    ctx.lineTo(x + d, y);
    ctx.lineTo(x, y + d);
    ctx.lineTo(x - d, y);
    ctx.closePath();
  } else {
    ctx.arc(x, y, r, 0, Math.PI * 2);
  }
}

/**
 * Topic positions: evenly spaced on one ring in hue order (0° at the top),
 * so neighbouring colors sit next to each other; neutral topics (Python,
 * Complexity, ...) close the circle.
 */
function topicPositions(nodes: GraphNode[]) {
  const topics = nodes
    .filter((node) => node.kind === "topic")
    .sort(
      (a, b) =>
        (a.hue ?? Number.POSITIVE_INFINITY) - (b.hue ?? Number.POSITIVE_INFINITY) ||
        a.title.localeCompare(b.title),
    );
  const positions = new Map<string, { x: number; y: number }>();
  topics.forEach((node, index) => {
    const angle = (index / topics.length) * Math.PI * 2 - Math.PI / 2;
    positions.set(node.id, { x: Math.cos(angle) * RING, y: Math.sin(angle) * RING });
  });
  return positions;
}

export function GraphView({ graph }: { graph: GraphData }) {
  const router = useRouter();
  const prefetch = useGraphPrefetch();
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const wrapRef = useRef<HTMLDivElement>(null);
  const [size, setSize] = useState({ width: 0, height: 0 });
  const [kinds, setKinds] = useState<Set<EntityKind>>(new Set(KINDS.map((item) => item.kind)));
  const [hovered, setHovered] = useState<SimNode | null>(null);
  const [palette, setPalette] = useState<Palette | null>(null);
  const transform = useRef<Transform>({ x: 0, y: 0, k: 1 });
  const toolbarRef = useRef<HTMLDivElement>(null);
  const [, redraw] = useState(0);

  const times = useMemo(() => {
    const all = [...graph.nodes.map((node) => node.time), ...graph.edges.map((edge) => edge.time)];
    return { min: Math.min(...all), max: Math.max(...all) };
  }, [graph]);
  const [time, setTime] = useState(times.max);
  const [playing, setPlaying] = useState(false);

  // Layout once for the whole graph, so the replay grows in place.
  const { nodes, edges, byKey } = useMemo(() => {
    const anchors = topicPositions(graph.nodes);
    const simNodes: SimNode[] = graph.nodes.map((node) => {
      const homes = node.topics.map((id) => anchors.get(id)).filter(Boolean) as {
        x: number;
        y: number;
      }[];
      const pull = node.kind === "topic" ? 1 : 0.5; // well inside the ring, clear of the topic labels
      const homeX = homes.length
        ? (homes.reduce((sum, home) => sum + home.x, 0) / homes.length) * pull
        : 0;
      const homeY = homes.length
        ? (homes.reduce((sum, home) => sum + home.y, 0) / homes.length) * pull
        : 0;
      const fixed = node.kind === "topic" ? anchors.get(node.id) : undefined;
      // Deterministic jitter (no Math.random), so the layout is stable across reloads.
      const seed = [...node.key].reduce((sum, char) => (sum * 31 + char.charCodeAt(0)) % 9973, 7);
      return {
        ...node,
        homeX,
        homeY,
        degree: 0,
        x: fixed?.x ?? homeX + ((seed % 41) - 20),
        y: fixed?.y ?? homeY + ((Math.floor(seed / 41) % 41) - 20),
        fx: fixed?.x,
        fy: fixed?.y,
      };
    });
    const index = new Map(simNodes.map((node) => [node.key, node]));
    const simEdges = graph.edges
      .filter((edge) => !edge.implicit)
      .map((edge) => ({
        source: index.get(edge.source) as SimNode,
        target: index.get(edge.target) as SimNode,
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
          .distance(40)
          .strength(0.04),
      )
      .force("charge", forceManyBody<SimNode>().strength(-22))
      .force(
        "collide",
        forceCollide<SimNode>((node) => radius(node) + 3),
      )
      .force("x", forceX<SimNode>((node) => node.homeX).strength(0.2))
      .force("y", forceY<SimNode>((node) => node.homeY).strength(0.2))
      .stop();
    for (let tick = 0; tick < 300; tick++) simulation.tick();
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
  const [filters, setFilters] = useState<KnowledgeFilters>(EMPTY_KNOWLEDGE_FILTERS);
  // Search and Topic filter: the nodes that stay on the graph. Topics stay on the ring while
  // only searching, so the wheel keeps its shape.
  const matches = useMemo(() => {
    const query = filters.query.trim();
    const keys = new Set<string>();
    for (const node of nodes) {
      const inTopic =
        !filters.topics.length ||
        (node.kind === "topic"
          ? filters.topics.includes(node.id)
          : node.topics.some((id) => filters.topics.includes(id)));
      const named = !query || node.kind === "topic" || fuzzyScoreFields(query, node.title) > 0;
      if (inTopic && named) keys.add(node.key);
    }
    return keys;
  }, [nodes, filters]);
  const topicOptions = useMemo(
    () =>
      nodes
        .filter((node) => node.kind === "topic")
        .map((node) => ({ value: node.id, label: node.title, tint: node.hue })),
    [nodes],
  );
  const isShown = useCallback(
    (node: SimNode) => kinds.has(node.kind) && visible.nodes.has(node.key) && matches.has(node.key),
    [kinds, visible, matches],
  );

  const fit = useCallback(() => {
    if (!size.width) return;
    // Measure the topic labels at full size, so the fit leaves room for all of them.
    const ctx = document.createElement("canvas").getContext("2d");
    if (ctx) {
      ctx.font = `500 ${TOPIC_LABEL_PX}px ${getComputedStyle(document.body).fontFamily}`;
    }
    const labels: TopicLabel[] = nodes
      .filter((node) => node.kind === "topic")
      .map((node) => ({
        x: node.x ?? 0,
        y: node.y ?? 0,
        r: radius(node),
        width: ctx?.measureText(node.title).width ?? 0,
      }));
    // Keep the top labels clear of the floating toolbar.
    const toolbar = toolbarRef.current;
    const inset = toolbar ? toolbar.offsetTop + toolbar.offsetHeight : 0;
    transform.current = fitView(size, labels, inset);
    redraw((value) => value + 1);
  }, [size, nodes]);
  useEffect(() => {
    fit();
    // Refit once the web font is in, since it sets the label widths.
    let live = true;
    document.fonts?.ready.then(() => live && fit());
    return () => {
      live = false;
    };
  }, [fit]);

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
    const font = getComputedStyle(document.body).fontFamily;

    // The wheel itself.
    ctx.beginPath();
    ctx.arc(0, 0, RING, 0, Math.PI * 2);
    ctx.strokeStyle = palette.ring;
    ctx.lineWidth = 1 / k;
    ctx.stroke();

    const focus = hovered ? (neighbors.get(hovered.key) ?? new Set<string>()) : null;
    const lit = (key: string) => !focus || key === hovered?.key || focus.has(key);

    // Links.
    for (const edge of edges) {
      if (edge.time > time || !isShown(edge.source) || !isShown(edge.target)) continue;
      const active =
        hovered && (edge.source.key === hovered.key || edge.target.key === hovered.key);
      ctx.globalAlpha = active ? 0.9 : focus ? 0.06 : 0.22;
      ctx.strokeStyle = active && hovered ? colorOf(hovered, palette) : palette.edge;
      ctx.lineWidth = (active ? 1.5 : 1) / k;
      ctx.beginPath();
      ctx.moveTo(edge.source.x ?? 0, edge.source.y ?? 0);
      ctx.lineTo(edge.target.x ?? 0, edge.target.y ?? 0);
      ctx.stroke();
    }

    // Nodes: problems first so bigger shapes sit on top.
    const order = { problem: 0, pattern: 1, template: 2, topic: 3 } as const;
    for (const node of [...nodes].sort((a, b) => order[a.kind] - order[b.kind])) {
      if (!isShown(node)) continue;
      const r = radius(node);
      const color = colorOf(node, palette);
      ctx.globalAlpha = lit(node.key) ? 1 : 0.15;
      shape(ctx, node, r);
      ctx.fillStyle = color;
      ctx.fill();
      ctx.strokeStyle = palette.bg;
      ctx.lineWidth = 1.5 / k;
      ctx.stroke();
      if (node.key === hovered?.key) {
        shape(ctx, node, r + 3 / k);
        ctx.strokeStyle = palette.text;
        ctx.lineWidth = 1.5 / k;
        ctx.stroke();
      }
    }

    // Labels: topics outside the ring; templates always; the rest on hover or zoom.
    ctx.globalAlpha = 1;
    ctx.textBaseline = "middle";
    for (const node of nodes) {
      if (!isShown(node) || !lit(node.key)) continue;
      const isTopic = node.kind === "topic";
      const show =
        isTopic ||
        node.kind === "template" ||
        node.key === hovered?.key ||
        (focus?.has(node.key) ?? false) ||
        k > 1.8;
      if (!show) continue;
      const px = node.x ?? 0;
      const py = node.y ?? 0;
      const fontSize = isTopic ? topicFontSize(k) : 11 / Math.max(k, 0.7);
      ctx.font = `${isTopic || node.kind === "template" ? 500 : 400} ${fontSize}px ${font}`;
      ctx.fillStyle = isTopic || node.key === hovered?.key ? palette.text : palette.muted;
      if (isTopic) {
        const anchor = topicLabelAnchor({ x: px, y: py, r: radius(node) }, k);
        ctx.textAlign = anchor.align;
        ctx.fillText(node.title, anchor.x, anchor.y);
      } else {
        ctx.textAlign = "left";
        ctx.fillText(node.title, px + radius(node) + 6 / k, py);
      }
    }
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
  const setView = (next: Transform) => {
    transform.current = next;
    redraw((value) => value + 1);
  };

  const hit = (wx: number, wy: number) => {
    let best: SimNode | null = null;
    let bestDistance = Number.POSITIVE_INFINITY;
    for (const node of nodes) {
      if (!isShown(node)) continue;
      const distance = Math.hypot((node.x ?? 0) - wx, (node.y ?? 0) - wy);
      if (distance < radius(node) + 6 / transform.current.k && distance < bestDistance) {
        best = node;
        bestDistance = distance;
      }
    }
    return best;
  };

  // Pointers down on the canvas (screen coords). One pans, two pinch-zoom; a press that
  // never moves opens the node under it.
  const pointers = useRef(new Map<number, Point>());
  const drag = useRef<{ from: Point; x: number; y: number; moved: boolean } | null>(null);
  const pinchStart = useRef<{ view: Transform; from: [Point, Point] } | null>(null);
  const startGesture = () => {
    const points = [...pointers.current.values()];
    if (points.length >= 2) {
      pinchStart.current = { view: transform.current, from: [points[0], points[1]] };
      drag.current = null;
    } else if (points.length === 1) {
      pinchStart.current = null;
      drag.current = { from: points[0], ...transform.current, moved: false };
    } else {
      pinchStart.current = null;
      drag.current = null;
    }
  };
  // A pointer lifted, cancelled or gone: whatever finger stays pans on, and never opens a node.
  const releasePointer = (id: number) => {
    pointers.current.delete(id);
    startGesture();
    if (drag.current) drag.current.moved = true;
  };

  const counts = Object.fromEntries(
    KINDS.map(({ kind }) => [
      kind,
      nodes.filter(
        (node) => node.kind === kind && visible.nodes.has(node.key) && matches.has(node.key),
      ).length,
    ]),
  ) as Record<EntityKind, number>;
  // Without the topic ring: what the filter leaves of what the replay and kinds show.
  const countable = nodes.filter(
    (node) => node.kind !== "topic" && kinds.has(node.kind) && visible.nodes.has(node.key),
  );
  const totalCount = countable.length;
  const shownCount = countable.filter((node) => matches.has(node.key)).length;
  const hoveredTopic =
    hovered && hovered.kind !== "topic" ? byKey.get(`topic:${hovered.topics[0]}`) : null;

  return (
    <div className="flex h-viewport flex-col">
      <ListPageHeader
        title="Graph"
        filterBar={
          <KnowledgeFilterBar
            filters={filters}
            onChange={setFilters}
            topicOptions={topicOptions}
            searchLabel="Search graph"
            placeholder="Search graph..."
            summary={isFiltering(filters) ? `${shownCount} of ${totalCount}` : null}
          />
        }
      />

      <div ref={wrapRef} className="relative min-h-0 flex-1 bg-gray-1">
        <canvas
          ref={canvasRef}
          className={cn(
            "absolute inset-0 size-full touch-none",
            hovered ? "cursor-pointer" : "cursor-grab",
          )}
          aria-label="Knowledge graph. Use the list below for keyboard access."
          onPointerDown={(event) => {
            if (event.pointerType === "mouse" && event.button !== 0) return;
            // Keep the gesture when the pointer crosses the toolbar or leaves the canvas.
            event.currentTarget.setPointerCapture(event.pointerId);
            const { sx, sy } = toWorld(event);
            pointers.current.set(event.pointerId, { x: sx, y: sy });
            startGesture();
          }}
          onPointerMove={(event) => {
            const { sx, sy, wx, wy } = toWorld(event);
            if (!pointers.current.has(event.pointerId)) {
              if (event.pointerType !== "mouse") return;
              const node = hit(wx, wy);
              if (node?.key !== hovered?.key) {
                setHovered(node);
                if (node) prefetch(node.href);
              }
              return;
            }
            pointers.current.set(event.pointerId, { x: sx, y: sy });
            const points = [...pointers.current.values()];
            if (pinchStart.current && points.length >= 2) {
              const { view, from } = pinchStart.current;
              setView(pinch(view, from, [points[0], points[1]]));
            } else if (drag.current) {
              const dx = sx - drag.current.from.x;
              const dy = sy - drag.current.from.y;
              const slop = event.pointerType === "mouse" ? 3 : 8; // a finger wobbles more
              if (Math.abs(dx) + Math.abs(dy) > slop) drag.current.moved = true;
              setView({ ...transform.current, x: drag.current.x + dx, y: drag.current.y + dy });
            }
          }}
          onPointerUp={(event) => {
            if (!pointers.current.has(event.pointerId)) return;
            const tap = drag.current && !drag.current.moved && !pinchStart.current;
            releasePointer(event.pointerId);
            if (!tap) return;
            const { wx, wy } = toWorld(event);
            const node = hit(wx, wy);
            if (node) router.push(node.href);
          }}
          onPointerCancel={(event) => releasePointer(event.pointerId)}
          onPointerLeave={(event) => {
            if (event.pointerType !== "mouse" || event.buttons) return;
            releasePointer(event.pointerId);
            setHovered(null);
          }}
          onWheel={(event) => {
            const { sx, sy } = toWorld(event);
            setView(zoomAt(transform.current, { x: sx, y: sy }, Math.exp(-event.deltaY * 0.0015)));
          }}
        />

        <div
          ref={toolbarRef}
          className="absolute top-3 right-3 flex items-center gap-1 rounded-card border border-gray-6 bg-gray-2 p-1"
        >
          {KINDS.map(({ kind, label }) => {
            const on = kinds.has(kind);
            return (
              <button
                key={kind}
                type="button"
                aria-pressed={on}
                aria-label={`${label} ${counts[kind]}`}
                title={label}
                onClick={() =>
                  setKinds((current) => {
                    const next = new Set(current);
                    if (next.has(kind)) next.delete(kind);
                    else next.add(kind);
                    return next;
                  })
                }
                className={cn(
                  "flex h-8 items-center gap-2 rounded-control px-2 text-13 transition-colors duration-150 ease-out sm:px-3",
                  on ? "bg-gray-4 text-gray-12" : "text-gray-10 hover:bg-gray-3 hover:text-gray-12",
                )}
              >
                <Glyph kind={kind} />
                <span className="hidden xl:inline">{label}</span>{" "}
                <span className="hidden text-12 text-gray-11 tabular-nums sm:inline">
                  {counts[kind]}
                </span>
              </button>
            );
          })}
          <Button
            variant="ghost"
            className="px-2 sm:px-3"
            aria-label="Reset view"
            title="Reset view"
            onClick={() => {
              setPlaying(false);
              setTime(times.max);
              setKinds(new Set(KINDS.map((item) => item.kind)));
              setFilters(EMPTY_KNOWLEDGE_FILTERS);
              setHovered(null);
              fit();
            }}
          >
            <RotateCcw strokeWidth={1.5} />
            <span className="hidden xl:inline">Reset view</span>
          </Button>
        </div>

        {hovered ? (
          <div className="pointer-events-none absolute top-3 left-3 flex max-w-popover animate-fade-in flex-col gap-1 rounded-card bg-gray-1 px-3 py-2 text-12 shadow-popover">
            <span className="font-medium text-13 text-gray-12">{hovered.title}</span>
            <span className="text-gray-11">
              {hovered.kind === "topic"
                ? `${hovered.problemCount ?? 0} problems`
                : [hovered.kind[0].toUpperCase() + hovered.kind.slice(1), hoveredTopic?.title]
                    .filter(Boolean)
                    .join(" · ")}
            </span>
            {neighbors.get(hovered.key)?.size ? (
              <span className="text-gray-10 tabular-nums">
                {neighbors.get(hovered.key)?.size} links
              </span>
            ) : null}
          </div>
        ) : null}

        <ul className="sr-only">
          {nodes.filter(isShown).map((node) => (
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
  const fill = "var(--gray-10)";
  return (
    <svg viewBox="0 0 12 12" className="size-3 shrink-0" aria-hidden="true">
      {kind === "topic" ? <circle cx={6} cy={6} r={5.5} fill={fill} /> : null}
      {kind === "problem" ? <circle cx={6} cy={6} r={3} fill={fill} /> : null}
      {kind === "template" ? <rect x={2} y={2} width={8} height={8} rx={1.5} fill={fill} /> : null}
      {kind === "pattern" ? <path d="M6 1.5 L10.5 6 L6 10.5 L1.5 6 Z" fill={fill} /> : null}
    </svg>
  );
}
