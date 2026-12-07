import type * as React from "react";
import { cn } from "@/lib/cn";

export function Stat({
  label,
  value,
  hint,
  className,
}: {
  label: string;
  value: React.ReactNode;
  hint?: React.ReactNode;
  className?: string;
}) {
  return (
    <div className={cn("flex flex-col gap-1", className)}>
      <span className="font-medium text-12 text-fg-muted">{label}</span>
      <span className="font-semibold text-24 text-fg tabular-nums tracking-tight">{value}</span>
      {hint ? <span className="text-12 text-fg-subtle tabular-nums">{hint}</span> : null}
    </div>
  );
}
