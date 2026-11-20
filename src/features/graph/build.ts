import type { Hue } from "@/lib/hues";
import type { EntityKind } from "@/lib/types";

export type GraphNode = {
  key: string; // `${kind}:${id}`
  kind: EntityKind;
  id: string;
  title: string;
  href: string;
  hue: Hue | null;
  /** When the node appears in the time replay (ms since epoch). */
  time: number;
};

export type GraphEdge = { source: string; target: string; time: number; implicit: boolean };

export type GraphData = { nodes: GraphNode[]; edges: GraphEdge[] };

type Input = {
  topics: { id: string; name: string; hue: Hue; created_at: string }[];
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
 */
export function buildGraph(input: Input): GraphData {
  const linked = new Set(
    input.links.flatMap((link) => [`${link.a_kind}:${link.a_id}`, `${link.b_kind}:${link.b_id}`]),
  );
  const ms = (iso: string) => new Date(iso).getTime();
  const nodes: GraphNode[] = [
    ...input.topics.map((topic) => ({
      key: `topic:${topic.id}`,
      kind: "topic" as const,
      id: topic.id,
      title: topic.name,
      href: `/patterns?topic=${topic.id}`,
      hue: topic.hue,
      time: ms(topic.created_at),
    })),
    ...input.problems
      .filter(
        (problem) => input.firstAttempt.has(problem.id) || linked.has(`problem:${problem.id}`),
      )
      .map((problem) => {
        const first = input.firstAttempt.get(problem.id);
        return {
          key: `problem:${problem.id}`,
          kind: "problem" as const,
          id: problem.id,
          title: problem.name,
          href: `/tracker?problem=${problem.id}`,
          hue: null,
          time: first
            ? Math.min(ms(`${first}T12:00:00Z`), ms(problem.created_at))
            : ms(problem.created_at),
        };
      }),
    ...input.templates.map((template) => ({
      key: `template:${template.id}`,
      kind: "template" as const,
      id: template.id,
      title: template.name,
      href: `/templates/${template.slug ?? template.id}`,
      hue: null,
      time: ms(template.created_at),
    })),
    ...input.patterns.map((pattern) => ({
      key: `pattern:${pattern.id}`,
      kind: "pattern" as const,
      id: pattern.id,
      title: pattern.title,
      href: `/patterns/${pattern.id}`,
      hue: null,
      time: ms(pattern.created_at),
    })),
  ];
  const byKey = new Map(nodes.map((node) => [node.key, node]));
  const edges: GraphEdge[] = [];
  for (const link of input.links) {
    const source = `${link.a_kind}:${link.a_id}`;
    const target = `${link.b_kind}:${link.b_id}`;
    if (byKey.has(source) && byKey.has(target)) {
      edges.push({ source, target, time: ms(link.created_at), implicit: false });
    }
  }
  const implicit = (kind: "problem" | "template", id: string, topicId: string | null) => {
    const source = `${kind}:${id}`;
    const target = `topic:${topicId}`;
    const node = byKey.get(source);
    if (topicId && node && byKey.has(target)) {
      edges.push({ source, target, time: node.time, implicit: true });
    }
  };
  for (const problem of input.problems) implicit("problem", problem.id, problem.topic_id);
  for (const template of input.templates) implicit("template", template.id, template.topic_id);

  // A node can't appear before what it connects to has… but an edge can't
  // appear before both ends exist.
  for (const edge of edges) {
    const source = byKey.get(edge.source);
    const target = byKey.get(edge.target);
    edge.time = Math.max(edge.time, source?.time ?? 0, target?.time ?? 0);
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
