import type { Tint } from "@/lib/tints";
import type { EntityKind } from "@/lib/types";

export type GraphNode = {
  key: string; // `${kind}:${id}`
  kind: EntityKind;
  id: string;
  title: string;
  href: string;
  hue: Tint;
  /** When the node appears in the time replay (ms since epoch). */
  time: number;
};

export type GraphEdge = { source: string; target: string; time: number; implicit: boolean };

export type GraphData = { nodes: GraphNode[]; edges: GraphEdge[] };

type Input = {
  topics: { id: string; name: string; hue: Tint; created_at: string }[];
  problems: { id: string; name: string; topic_id: string | null; created_at: string }[];
  firstAttempt: Map<string, string>;
  templates: {
    id: string;
    name: string;
    slug: string | null;
    topic_id: string | null;
    created_at: string;
  }[];
  patterns: { id: string; title: string; created_at: string }[];
  links: {
    a_kind: EntityKind;
    a_id: string;
    b_kind: EntityKind;
    b_id: string;
    created_at: string;
  }[];
};

/**
 * Nodes for every topic, template and pattern, plus problems that have an
 * attempt or a link (unattempted catalog entries would only add noise).
 * Edges are the `links` rows plus implicit problem/template → topic edges.
 *
 * Timeline ("when did this enter my head?"):
 *  - topics exist from the start;
 *  - a problem appears on its first attempt;
 *  - a template or pattern appears with the earliest attempted problem it is
 *    linked to; unattempted problems inherit from their templates/patterns;
 *    anything still undated falls back to its created_at;
 *  - an edge appears once both of its ends exist.
 */
export function buildGraph(input: Input): GraphData {
  const linked = new Set(
    input.links.flatMap((link) => [`${link.a_kind}:${link.a_id}`, `${link.b_kind}:${link.b_id}`]),
  );
  const ms = (iso: string) => new Date(iso).getTime();
  const created = new Map<string, number>();
  const nodes: GraphNode[] = [];
  const add = (node: Omit<GraphNode, "time">, createdAt: string) => {
    nodes.push({ ...node, time: Number.NaN });
    created.set(node.key, ms(createdAt));
  };

  for (const topic of input.topics) {
    add(
      {
        key: `topic:${topic.id}`,
        kind: "topic",
        id: topic.id,
        title: topic.name,
        href: `/patterns?topic=${topic.id}`,
        hue: topic.hue,
      },
      topic.created_at,
    );
  }
  for (const problem of input.problems) {
    if (!input.firstAttempt.has(problem.id) && !linked.has(`problem:${problem.id}`)) continue;
    add(
      {
        key: `problem:${problem.id}`,
        kind: "problem",
        id: problem.id,
        title: problem.name,
        href: `/tracker?problem=${problem.id}`,
        hue: null,
      },
      problem.created_at,
    );
  }
  for (const template of input.templates) {
    add(
      {
        key: `template:${template.id}`,
        kind: "template",
        id: template.id,
        title: template.name,
        href: `/templates/${template.slug ?? template.id}`,
        hue: null,
      },
      template.created_at,
    );
  }
  for (const pattern of input.patterns) {
    add(
      {
        key: `pattern:${pattern.id}`,
        kind: "pattern",
        id: pattern.id,
        title: pattern.title,
        href: `/patterns/${pattern.id}`,
        hue: null,
      },
      pattern.created_at,
    );
  }
  const byKey = new Map(nodes.map((node) => [node.key, node]));

  const edges: GraphEdge[] = [];
  for (const link of input.links) {
    const source = `${link.a_kind}:${link.a_id}`;
    const target = `${link.b_kind}:${link.b_id}`;
    if (byKey.has(source) && byKey.has(target))
      edges.push({ source, target, time: 0, implicit: false });
  }
  const implicit = (kind: "problem" | "template", id: string, topicId: string | null) => {
    const source = `${kind}:${id}`;
    const target = `topic:${topicId}`;
    if (topicId && byKey.has(source) && byKey.has(target))
      edges.push({ source, target, time: 0, implicit: true });
  };
  for (const problem of input.problems) implicit("problem", problem.id, problem.topic_id);
  for (const template of input.templates) implicit("template", template.id, template.topic_id);

  // 1. Anchors: attempted problems.
  for (const node of nodes) {
    const first = node.kind === "problem" ? input.firstAttempt.get(node.id) : undefined;
    if (first) node.time = ms(`${first}T12:00:00Z`);
  }
  // 2. Propagate along explicit links: templates/patterns from problems, then
  //    unattempted problems (and pattern ↔ template) from those. A few passes suffice.
  const neighbours = new Map<string, string[]>();
  for (const edge of edges) {
    if (edge.implicit) continue;
    neighbours.set(edge.source, [...(neighbours.get(edge.source) ?? []), edge.target]);
    neighbours.set(edge.target, [...(neighbours.get(edge.target) ?? []), edge.source]);
  }
  for (let pass = 0; pass < 3; pass++) {
    for (const node of nodes) {
      if (node.kind === "topic" || !Number.isNaN(node.time)) continue;
      const known = (neighbours.get(node.key) ?? [])
        .map((key) => byKey.get(key)?.time ?? Number.NaN)
        .filter((time) => !Number.isNaN(time));
      if (known.length && (pass > 0 || node.kind !== "problem")) node.time = Math.min(...known);
    }
  }
  // 3. Fallback: creation time.
  for (const node of nodes) {
    if (node.kind !== "topic" && Number.isNaN(node.time))
      node.time = created.get(node.key) ?? Date.now();
  }
  // 4. Topics are there from the start.
  const start = Math.min(
    ...nodes.filter((node) => node.kind !== "topic").map((node) => node.time),
    Date.now(),
  );
  for (const node of nodes) if (node.kind === "topic") node.time = start;
  // 5. An edge exists once both ends do.
  for (const edge of edges) {
    edge.time = Math.max(byKey.get(edge.source)?.time ?? 0, byKey.get(edge.target)?.time ?? 0);
  }
  return { nodes, edges };
}

/** Nodes/edges visible at time `t` of the replay. */
export function visibleAt(graph: GraphData, t: number) {
  const nodes = new Set(graph.nodes.filter((node) => node.time <= t).map((node) => node.key));
  const edges = graph.edges.filter(
    (edge) => edge.time <= t && nodes.has(edge.source) && nodes.has(edge.target),
  );
  return { nodes, edges };
}
