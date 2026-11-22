import type { GraphData } from "./build";

/** Topics are seeded for every account, so only Problem, Template and Pattern nodes count. */
export function isGraphEmpty(graph: GraphData) {
  return graph.nodes.every((node) => node.kind === "topic");
}
