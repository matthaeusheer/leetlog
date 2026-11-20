import type * as React from "react";
import { cn } from "@/lib/cn";

export function Card({ className, ...props }: React.ComponentProps<"div">) {
  return (
    <div className={cn("rounded-card border border-gray-6 bg-gray-1", className)} {...props} />
  );
}

export function CardHeader({
  title,
  action,
  className,
}: {
  title: React.ReactNode;
  action?: React.ReactNode;
  className?: string;
}) {
  return (
    <div className={cn("flex h-12 items-center justify-between gap-2 px-4", className)}>
      <h2 className="font-medium text-14 text-gray-12">{title}</h2>
      {action}
    </div>
  );
}
