"use client";

import { Check } from "lucide-react";
import { DropdownMenu as M } from "radix-ui";
import type * as React from "react";
import { cn } from "@/lib/cn";

export const DropdownMenu = M.Root;
export const DropdownMenuTrigger = M.Trigger;

export function DropdownMenuContent({
  className,
  sideOffset = 4,
  ...props
}: React.ComponentProps<typeof M.Content>) {
  return (
    <M.Portal>
      <M.Content
        sideOffset={sideOffset}
        className={cn(
          "z-50 min-w-col-md animate-pop-in rounded-card bg-canvas p-1 shadow-popover",
          className,
        )}
        {...props}
      />
    </M.Portal>
  );
}

export function DropdownMenuItem({ className, ...props }: React.ComponentProps<typeof M.Item>) {
  return (
    <M.Item
      className={cn(
        "flex h-8 cursor-default select-none items-center gap-2 rounded-control px-2 text-14 text-fg outline-none data-highlighted:bg-element-hover [&_svg]:size-4 [&_svg]:text-fg-muted",
        className,
      )}
      {...props}
    />
  );
}

export const DropdownMenuRadioGroup = M.RadioGroup;

/** One choice of a `DropdownMenuRadioGroup`, checked at the end of the row. */
export function DropdownMenuRadioItem({
  className,
  children,
  ...props
}: React.ComponentProps<typeof M.RadioItem>) {
  return (
    <M.RadioItem
      className={cn(
        "flex h-8 cursor-default select-none items-center gap-2 rounded-control px-2 text-14 text-fg outline-none data-highlighted:bg-element-hover [&_svg]:size-4 [&_svg]:text-fg-muted",
        className,
      )}
      {...props}
    >
      {children}
      <M.ItemIndicator className="ml-auto">
        <Check aria-hidden="true" />
      </M.ItemIndicator>
    </M.RadioItem>
  );
}

export function DropdownMenuLabel({ className, ...props }: React.ComponentProps<typeof M.Label>) {
  return <M.Label className={cn("px-2 py-1 text-12 text-fg-muted", className)} {...props} />;
}

export function DropdownMenuSeparator() {
  return <M.Separator className="-mx-1 my-1 h-px bg-line" />;
}
