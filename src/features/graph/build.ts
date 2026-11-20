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
  /** Topics this node belongs to (its own id for topics). Drives color and position. */
  topics: string[];
  /** Problems: solved at least once (with or without help). */
  solved?: boolean;
  /** Topics: number of problems in the topic (drives size). */
  problemCount?: number;
};

export type GraphEdge = { source: string; target: string; time: number; implicit: boolean };

export type GraphData = { nodes: GraphNode[]; edges: GraphEdge[] };

type Input = {
  topics: { id: string; name: string; hue: Tint; created_at: string }[];
  problems: { id: string; name: string; topic_id: string | null; created_at: string }[];
  firstAttempt: Map<string, string>;
  solved?: Set<string>;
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
 * Nodes for every topic, template and pattern, plus the problems you have
 * attempted (unattempted catalog entries would only add noise).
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
  const add = (node: Omit<GraphNode, "time" | "topics">, createdAt: string) => {
    nodes.push({ ...node, time: Number.NaN, topics: [] });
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
    // Only problems you've practised; untouched catalog entries would just be noise.
    if (!input.firstAttempt.has(problem.id)) continue;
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

  // Membership and color: a node takes its topic's hue (patterns: first linked topic).
  const topicHue = new Map(input.topics.map((topic) => [topic.id, topic.hue]));
  const problemTopic = new Map(input.problems.map((problem) => [problem.id, problem.topic_id]));
  const templateTopic = new Map(
    input.templates.map((template) => [template.id, template.topic_id]),
  );
  const linkedTopics = new Map<string, string[]>();
  for (const link of input.links) {
    if (link.a_kind === "topic")
      linkedTopics.set(`${link.b_kind}:${link.b_id}`, [
        ...(linkedTopics.get(`${link.b_kind}:${link.b_id}`) ?? []),
        link.a_id,
      ]);
    if (link.b_kind === "topic")
      linkedTopics.set(`${link.a_kind}:${link.a_id}`, [
        ...(linkedTopics.get(`${link.a_kind}:${link.a_id}`) ?? []),
        link.b_id,
      ]);
  }
  const problemCount = new Map<string, number>();
  for (const node of nodes) {
    const own =
      node.kind === "topic"
        ? [node.id]
        : node.kind === "problem"
          ? [problemTopic.get(node.id)]
          : node.kind === "template"
            ? [templateTopic.get(node.id)]
            : [];
    const all = [
      ...new Set(
        [...own, ...(linkedTopics.get(node.key) ?? [])].filter((id): id is string => Boolean(id)),
      ),
    ];
    // Hued topics drive color and position; neutral ones (Python, ...) only when alone.
    const hued = all.filter((id) => topicHue.get(id) != null);
    node.topics = node.kind === "topic" ? all : hued.length ? hued : all;
    if (node.kind !== "topic") node.hue = hued.length ? (topicHue.get(hued[0]) ?? null) : null;
    if (node.kind === "problem") {
      node.solved = input.solved?.has(node.id) ?? false;
      const topic = problemTopic.get(node.id);
      if (topic) problemCount.set(topic, (problemCount.get(topic) ?? 0) + 1);
    }
  }
  for (const problem of input.problems) {
    // Count every problem in the topic (incl. unattempted catalog entries) for sizing.
    if (problem.topic_id && !byKey.has(`problem:${problem.id}`)) {
      problemCount.set(problem.topic_id, (problemCount.get(problem.topic_id) ?? 0) + 1);
    }
  }
  for (const node of nodes)
    if (node.kind === "topic") node.problemCount = problemCount.get(node.id) ?? 0;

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
