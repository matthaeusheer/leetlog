import type * as React from "react";
import { cn } from "@/lib/cn";

/** Title + actions. Deliberately no subtitle: the content explains itself. */
export function PageHeader({
  title,
  actions,
  className,
}: {
  title: React.ReactNode;
  actions?: React.ReactNode;
  className?: string;
}) {
  return (
    <header
      className={cn("flex min-h-16 flex-wrap items-center justify-between gap-3 py-4", className)}
    >
      <h1 className="truncate font-semibold text-20 text-gray-12 tracking-tight">{title}</h1>
      {actions ? <div className="flex flex-wrap items-center gap-2">{actions}</div> : null}
    </header>
  );
}

/**
 * The header of the four list pages (Tracker, Templates, Patterns, Graph): a title row of fixed
 * height, then the Filter bar, both on the page's 16px gutter. One component, so the title and the
 * search field sit on the same pixels on all four; the page scrolls below it. The actions share
 * the title's row at every width: they shrink instead of wrapping.
 */
export function ListPageHeader({
  title,
  actions,
  filterBar,
}: {
  title: string;
  actions?: React.ReactNode;
  /** A `FilterBar`. Left out only when there is nothing to search. */
  filterBar?: React.ReactNode;
}) {
  return (
    <header data-page-header className="shrink-0">
      <div className="border-gray-6 border-b">
        <div className="flex h-16 items-center gap-3 px-4">
          <h1 className="shrink-0 font-semibold text-20 text-gray-12 tracking-tight">{title}</h1>
          {actions ? (
            <div className="flex min-w-0 flex-1 items-center justify-end gap-2">{actions}</div>
          ) : null}
        </div>
      </div>
      {filterBar}
    </header>
  );
}

/** Standard content column. The list pages skip it: they are full-bleed below their header. */
export function PageColumn({ className, ...props }: React.ComponentProps<"div">) {
  return (
    <div className={cn("mx-auto w-full max-w-content px-4 pb-16 lg:px-8", className)} {...props} />
  );
}
