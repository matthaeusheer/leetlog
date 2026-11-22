import { Card, CardHeader } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { PageColumn, PageHeader } from "./page-header";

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

export function TrackerSkeleton() {
  return (
    <div className="flex h-viewport flex-col">
      <div className="flex flex-wrap items-center justify-between gap-3 px-4 py-4">
        <h1 className="font-semibold text-20 tracking-tight">Tracker</h1>
        <Skeleton className="h-8 w-full sm:w-sheet" />
      </div>
      <Loading />
      <div className="flex flex-col gap-px border-gray-6 border-t">
        <Skeleton className="h-8 rounded-none" />
        {Array.from({ length: 18 }, (_, index) => (
          // biome-ignore lint/suspicious/noArrayIndexKey: static placeholder rows
          <Skeleton key={index} className="h-8 rounded-none bg-gray-3" />
        ))}
      </div>
    </div>
  );
}

/** A list of cards (Templates, Patterns). */
export function CardListSkeleton({ title }: { title: string }) {
  return (
    <PageColumn className="max-w-none">
      <PageHeader title={title} />
      <Loading />
      <div className="gap-4 lg:columns-2 2xl:columns-3">
        {Array.from({ length: 6 }, (_, index) => (
          // biome-ignore lint/suspicious/noArrayIndexKey: static placeholder cards
          <Skeleton key={index} className="mb-4 h-40 break-inside-avoid rounded-card" />
        ))}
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
