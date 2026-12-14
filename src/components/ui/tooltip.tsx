"use client";

import { Tooltip as T } from "radix-ui";
import * as React from "react";
import { cn } from "@/lib/cn";

export const TooltipProvider = T.Provider;

/** Every tooltip's pill, the chart's too: dark in both themes, bordered on the dark page. */
export const TOOLTIP_SURFACE =
  "rounded-control border border-line-inverse bg-inverse px-2 py-1 text-12 text-fg-inverse dark:border-line dark:bg-element dark:text-fg";

export function Tooltip({
  content,
  children,
  side = "top",
  delay,
  open,
  onOpenChange,
}: {
  content: React.ReactNode;
  children: React.ReactNode;
  side?: "top" | "right" | "bottom" | "left";
  /**
   * Waits this long on hover and on keyboard focus too (Radix opens on focus at once), so moving
   * through a list never flashes one. Not with `open`.
   */
  delay?: number;
  /** Controlled, e.g. to show it only when the text is cut off. */
  open?: boolean;
  onOpenChange?: (open: boolean) => void;
}) {
  const [shown, setShown] = React.useState(false);
  const timer = React.useRef(0);
  React.useEffect(() => () => window.clearTimeout(timer.current), []);
  const delayed = delay !== undefined && open === undefined;

  return (
    <T.Root
      delayDuration={delay}
      open={delayed ? shown : open}
      onOpenChange={(next) => {
        window.clearTimeout(timer.current);
        if (delayed) setShown(next);
        onOpenChange?.(next);
      }}
    >
      <T.Trigger
        asChild
        onFocus={
          delayed
            ? (event) => {
                // Skip Radix's instant open; only keyboard focus opens it, after the delay.
                event.preventDefault();
                if (!event.currentTarget.matches(":focus-visible")) return;
                window.clearTimeout(timer.current);
                timer.current = window.setTimeout(() => {
                  // What Radix sends on its own opens, so any other open tooltip closes.
                  document.dispatchEvent(new CustomEvent("tooltip.open"));
                  setShown(true);
                }, delay);
              }
            : undefined
        }
        // A pending open never lands after focus has moved on or Escape.
        onBlur={delayed ? () => window.clearTimeout(timer.current) : undefined}
        onKeyDown={
          delayed
            ? (event) => {
                if (event.key === "Escape") window.clearTimeout(timer.current);
              }
            : undefined
        }
      >
        {children}
      </T.Trigger>
      <T.Portal>
        <T.Content
          side={side}
          sideOffset={4}
          className={cn("z-50 animate-fade-in", TOOLTIP_SURFACE)}
        >
          {content}
        </T.Content>
      </T.Portal>
    </T.Root>
  );
}

export function TooltipContentClass() {
  return cn("");
}
