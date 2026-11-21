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

/** Standard content column. Full-bleed views (tracker, graph) skip it. */
export function PageColumn({ className, ...props }: React.ComponentProps<"div">) {
  return (
    <div className={cn("mx-auto w-full max-w-content px-4 pb-16 lg:px-8", className)} {...props} />
  );
}
