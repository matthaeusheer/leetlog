import type * as React from "react";
import { Card, CardHeader } from "@/components/ui/card";
import { FilterBarPlaceholder } from "@/components/ui/filter-bar-placeholder";
import { Skeleton } from "@/components/ui/skeleton";
import { ListPageHeader, PageColumn, PageHeader } from "./page-header";

/**
 * The page shells shown at once on a sidebar click (and prefetched with the link),
 * while the page's data loads on the server. Each keeps its page's title and layout
 * so nothing jumps when the content arrives.
 */

function Loading() {
  return <output className="sr-only">Loading</output>;
}

export function DashboardSkeleton() {
  return (
    <PageColumn>
      <PageHeader title="Dashboard" />
      <Loading />
      <div className="grid grid-cols-1 gap-4 xl:grid-cols-20">
        <Card className="p-6 xl:col-span-11">
          <Skeleton className="h-4 w-24" />
          <Skeleton className="mt-4 h-8 w-32" />
          <Skeleton className="mt-6 h-2 w-full" />
          <div className="mt-6 grid grid-cols-2 gap-4 sm:grid-cols-4">
            {["a", "b", "c", "d"].map((key) => (
              <Skeleton key={key} className="h-10" />
            ))}
          </div>
        </Card>
        <Card className="xl:col-span-9">
          <CardHeader title="Redo" />
          <div className="flex flex-col gap-2 px-4 pb-4">
            {["a", "b", "c"].map((key) => (
              <Skeleton key={key} className="h-8" />
            ))}
          </div>
        </Card>
        <Card className="p-4 xl:col-span-20">
          <Skeleton className="h-32" />
        </Card>
        <Card className="xl:col-span-11">
          <CardHeader title="Topics" />
          <div className="flex flex-col gap-2 px-4 pb-4">
            {["a", "b", "c", "d"].map((key) => (
              <Skeleton key={key} className="h-5" />
            ))}
          </div>
        </Card>
        <Card className="xl:col-span-9">
          <CardHeader title="Recent" />
          <div className="flex flex-col gap-2 px-4 pb-4">
            {["a", "b", "c", "d"].map((key) => (
              <Skeleton key={key} className="h-5" />
            ))}
          </div>
        </Card>
      </div>
    </PageColumn>
  );
}

/** A list page's header while it loads: the real header with a placeholder search field. */
function ListPageSkeleton({
  title,
  search,
  actions,
  children,
}: {
  title: string;
  /** The search field's placeholder on the real page. */
  search: string;
  actions?: React.ReactNode;
  children?: React.ReactNode;
}) {
  return (
    <div className="flex h-viewport flex-col overflow-hidden">
      <ListPageHeader
        title={title}
        actions={actions}
        filterBar={<FilterBarPlaceholder placeholder={search} />}
      />
      <Loading />
      {children}
    </div>
  );
}

export function TrackerSkeleton() {
  return (
    <ListPageSkeleton
      title="Tracker"
      search="Search problems..."
      actions={<Skeleton className="h-8 w-full max-w-sheet" />}
    >
      <div className="flex flex-col gap-px">
        {Array.from({ length: 18 }, (_, index) => (
          // biome-ignore lint/suspicious/noArrayIndexKey: static placeholder rows
          <Skeleton key={index} className="h-8 shrink-0 rounded-none bg-element" />
        ))}
      </div>
    </ListPageSkeleton>
  );
}

/** A list of cards (Templates, Patterns). */
export function CardListSkeleton({ title }: { title: string }) {
  return (
    <ListPageSkeleton title={title} search={`Search ${title.toLowerCase()}...`}>
      <div className="gap-4 px-4 pt-4 lg:columns-2 2xl:columns-3">
        {Array.from({ length: 6 }, (_, index) => (
          // biome-ignore lint/suspicious/noArrayIndexKey: static placeholder cards
          <Skeleton key={index} className="mb-4 h-40 break-inside-avoid rounded-card" />
        ))}
      </div>
    </ListPageSkeleton>
  );
}

/** The Graph: its header and an empty canvas. */
export function GraphSkeleton() {
  return <ListPageSkeleton title="Graph" search="Search graph..." />;
}

/** Skills: its title, then the Investment and Speed cards. */
export function SkillsSkeleton() {
  return (
    <PageColumn>
      <PageHeader title="Skills" />
      <Loading />
      <div className="flex flex-col gap-4">
        <Card>
          <CardHeader title="Investment" />
          <div className="flex flex-col gap-2 px-4 pb-4">
            {["a", "b", "c", "d", "e", "f"].map((key) => (
              <Skeleton key={key} className="h-6" />
            ))}
          </div>
        </Card>
        <Card>
          <CardHeader title="Speed" />
          <div className="flex flex-col gap-2 px-4 pb-4">
            {["a", "b", "c", "d"].map((key) => (
              <Skeleton key={key} className="h-6" />
            ))}
          </div>
        </Card>
      </div>
    </PageColumn>
  );
}

/** Any other page: a title-less column of blocks. */
export function PageSkeleton() {
  return (
    <PageColumn>
      <Loading />
      <Skeleton className="mt-6 h-6 w-48" />
      <Skeleton className="mt-6 h-64 rounded-card" />
    </PageColumn>
  );
}
