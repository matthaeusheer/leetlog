import type { KnowledgeFilters } from "@/features/knowledge/knowledge-filter-bar";
import { fuzzyScoreFields } from "@/lib/fuzzy";
import type { GraphNode } from "./build";

/**
 * Keys of the nodes the Filter bar keeps on the graph: Kind, Topic and search. Topics are the
 * wheel, so Kind and search filter only what sits inside the ring; a Topic filter keeps the
 * chosen topics and their members.
 */
export function graphMatches(nodes: GraphNode[], filters: KnowledgeFilters): Set<string> {
  const query = filters.query.trim();
  const keys = new Set<string>();
  for (const node of nodes) {
    const ofKind =
      !filters.kinds.length || node.kind === "topic" || filters.kinds.includes(node.kind);
    const inTopic =
      !filters.topics.length ||
      (node.kind === "topic"
        ? filters.topics.includes(node.id)
        : node.topics.some((id) => filters.topics.includes(id)));
    const named = !query || node.kind === "topic" || fuzzyScoreFields(query, node.title) > 0;
    if (ofKind && inTopic && named) keys.add(node.key);
  }
  return keys;
}
