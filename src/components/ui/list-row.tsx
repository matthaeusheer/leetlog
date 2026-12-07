import { cva, type VariantProps } from "class-variance-authority";
import { Slot } from "radix-ui";
import type * as React from "react";
import { cn } from "@/lib/cn";

/** A full-width tappable row in a list: hover surface, press element, inset focus. */
const listRowVariants = cva(
  "w-full text-left transition-colors duration-150 ease-out hover:bg-surface focus-visible:-outline-offset-2 active:bg-element",
  {
    variants: {
      size: {
        /** 44px phone-sheet row. */
        tap: "flex min-h-tap items-center gap-2 px-4 text-14",
        /** Height, padding and layout come from the caller. */
        auto: "",
      },
      tone: {
        selected: "bg-accent-subtle hover:bg-accent-subtle",
        highlight: "bg-highlight hover:bg-highlight",
      },
    },
    defaultVariants: { size: "auto" },
  },
);

export type ListRowProps = React.ComponentProps<"button"> &
  VariantProps<typeof listRowVariants> & { asChild?: boolean };

export function ListRow({ className, size, tone, asChild, type, ...props }: ListRowProps) {
  const Comp = asChild ? Slot.Root : "button";
  return (
    <Comp
      type={asChild ? undefined : (type ?? "button")}
      className={cn(listRowVariants({ size, tone }), className)}
      {...props}
    />
  );
}
