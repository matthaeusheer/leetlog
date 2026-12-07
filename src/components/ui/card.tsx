import type * as React from "react";
import { cn } from "@/lib/cn";

export function Card({ className, ...props }: React.ComponentProps<"div">) {
  return (
    <div
      className={cn("overflow-hidden rounded-card border border-line bg-canvas", className)}
      {...props}
    />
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
      <h2 className="font-medium text-14 text-fg">{title}</h2>
      {action}
    </div>
  );
}

/**
 * Two-tone card, Vercel style (Account, Settings): a lighter body with the
 * title, description and control, and a darker `CardFooter` for the hint and
 * the action. Use both inside one `Card`.
 */
export function CardBody({
  title,
  description,
  children,
  className,
}: {
  title: React.ReactNode;
  description?: React.ReactNode;
  children?: React.ReactNode;
  className?: string;
}) {
  return (
    <div className={cn("flex flex-col gap-4 bg-card-body p-6", className)}>
      <div className="flex flex-col gap-1">
        <h2 className="font-semibold text-16 text-fg tracking-tight">{title}</h2>
        {description ? <p className="text-14 text-fg-muted">{description}</p> : null}
      </div>
      {children}
    </div>
  );
}

export function CardFooter({ className, ...props }: React.ComponentProps<"div">) {
  return (
    <div
      className={cn(
        "flex flex-wrap items-center justify-between gap-x-6 gap-y-2 border-line border-t bg-card-footer px-6 py-3 text-13 text-fg-muted",
        className,
      )}
      {...props}
    />
  );
}
