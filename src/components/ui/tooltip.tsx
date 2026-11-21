"use client";

import { Tooltip as T } from "radix-ui";
import type * as React from "react";
import { cn } from "@/lib/cn";

export const TooltipProvider = T.Provider;

export function Tooltip({
  content,
  children,
  side = "top",
}: {
  content: React.ReactNode;
  children: React.ReactNode;
  side?: "top" | "right" | "bottom" | "left";
}) {
  return (
    <T.Root>
      <T.Trigger asChild>{children}</T.Trigger>
      <T.Portal>
        <T.Content
          side={side}
          sideOffset={4}
          className="z-50 animate-fade-in rounded-control bg-gray-12 px-2 py-1 text-12 text-gray-1"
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
