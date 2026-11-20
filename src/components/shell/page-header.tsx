import type * as React from "react";
import { cn } from "@/lib/cn";

export function PageHeader({
  title,
  description,
  actions,
  className,
}: {
  title: React.ReactNode;
  description?: React.ReactNode;
  actions?: React.ReactNode;
  className?: string;
}) {
  return (
    <header
      className={cn("flex min-h-16 flex-wrap items-center justify-between gap-3 py-4", className)}
    >
      <div className="flex min-w-0 flex-col gap-1">
        <h1 className="truncate font-semibold text-20 text-gray-12 tracking-tight">{title}</h1>
        {description ? <p className="text-13 text-gray-11">{description}</p> : null}
      </div>
      {actions ? <div className="flex items-center gap-2">{actions}</div> : null}
    </header>
  );
}

/** Standard content column. Full-bleed views (tracker, graph) skip it. */
export function PageColumn({ className, ...props }: React.ComponentProps<"div">) {
  return (
    <div className={cn("mx-auto w-full max-w-content px-4 pb-16 lg:px-8", className)} {...props} />
  );
}
