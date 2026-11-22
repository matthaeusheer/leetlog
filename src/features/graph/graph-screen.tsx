"use client";

import { Share2 } from "lucide-react";
import dynamic from "next/dynamic";
import Link from "next/link";
import { ListPageHeader } from "@/components/shell/page-header";
import { GraphSkeleton } from "@/components/shell/skeletons";
import { Button } from "@/components/ui/button";
import { EmptyState } from "@/components/ui/empty-state";
import type { GraphData } from "./build";
import { isGraphEmpty } from "./empty";

/**
 * The graph is drawn on a canvas in the browser, so the view (and d3-force, and the 300-tick
 * layout it runs while rendering) never needs to run on the server. Loading it client-only
 * keeps that work out of the page's server render and out of the first-load JavaScript.
 */
function GraphLoadFailed() {
  return (
    <>
      <ListPageHeader title="Graph" />
      <EmptyState
        icon={Share2}
        title="The graph could not load"
        description="Reload the page to try again."
      />
    </>
  );
}

const GraphView = dynamic(
  () =>
    import("./graph-view").then(
      (module) => module.GraphView,
      // A chunk that cannot load: offline, or removed by a deploy while the tab stayed open.
      () => GraphLoadFailed,
    ),
  {
    ssr: false,
    // The header paints at once, in the spot the real one takes over.
    loading: () => <GraphSkeleton />,
  },
);

/** The graph, or (nothing attempted or added yet) an explanation that renders without the heavy view. */
export function GraphScreen({ graph }: { graph: GraphData }) {
  if (isGraphEmpty(graph)) {
    return (
      <>
        <ListPageHeader title="Graph" />
        <EmptyState
          icon={Share2}
          title="Nothing to graph yet"
          description="The graph connects your Problems, templates and patterns by topic and by the links you add, and replays how your knowledge grew. Log an attempt, or add a template or pattern, to put the first node on it."
          action={
            <div className="flex flex-wrap items-center gap-2">
              <Button asChild variant="primary">
                <Link href="/tracker">Open the tracker</Link>
              </Button>
              <Button asChild>
                <Link href="/templates">Add a template</Link>
              </Button>
            </div>
          }
        />
      </>
    );
  }
  return <GraphView graph={graph} />;
}
