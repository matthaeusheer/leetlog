import { cn } from "@/lib/cn";

/** A small outlined label after a title: "Beta" on a feature that is still being polished. */
export function Badge({ children, className }: { children: string; className?: string }) {
  return (
    <span
      className={cn(
        "inline-flex h-5 shrink-0 items-center rounded-chip border border-line px-2 font-medium text-12 text-fg-muted tracking-normal",
        className,
      )}
    >
      {children}
    </span>
  );
}
