"use client";

import { Popover as P } from "radix-ui";
import type * as React from "react";
import { cn } from "@/lib/cn";

export const Popover = P.Root;
export const PopoverTrigger = P.Trigger;
export const PopoverAnchor = P.Anchor;

export function PopoverContent({
  className,
  align = "start",
  sideOffset = 4,
  ...props
}: React.ComponentProps<typeof P.Content>) {
  return (
    <P.Portal>
      <P.Content
        align={align}
        sideOffset={sideOffset}
        className={cn(
          "z-50 animate-pop-in rounded-card bg-gray-1 text-gray-12 shadow-popover outline-none",
          className,
        )}
        {...props}
      />
    </P.Portal>
  );
}
