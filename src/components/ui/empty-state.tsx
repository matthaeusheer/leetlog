import type { LucideIcon } from "lucide-react";
import type * as React from "react";
import { cn } from "@/lib/cn";

export function EmptyState({
  icon: Icon,
  title,
  description,
  action,
  className,
}: {
  icon?: LucideIcon;
  title: string;
  description?: React.ReactNode;
  action?: React.ReactNode;
  className?: string;
}) {
  return (
    <div className={cn("flex flex-col items-start gap-2 px-4 py-8", className)}>
      {Icon ? <Icon className="size-4 text-gray-9" strokeWidth={1.5} /> : null}
      <p className="font-medium text-14 text-gray-12">{title}</p>
      {description ? <p className="text-13 text-gray-11">{description}</p> : null}
      {action ? <div className="pt-2">{action}</div> : null}
    </div>
  );
}
