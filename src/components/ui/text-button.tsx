import { cva, type VariantProps } from "class-variance-authority";
import { Slot } from "radix-ui";
import type * as React from "react";
import { cn } from "@/lib/cn";

/** A quiet text action ("Show more", "+3", "Clear filters"). Size and padding come from the caller. */
const textButtonVariants = cva("rounded-chip hover:underline", {
  variants: {
    tone: {
      muted: "text-fg-muted hover:text-fg",
      accent: "text-accent-text",
    },
  },
  defaultVariants: { tone: "muted" },
});

export type TextButtonProps = React.ComponentProps<"button"> &
  VariantProps<typeof textButtonVariants> & { asChild?: boolean };

export function TextButton({ className, tone, asChild, type, ...props }: TextButtonProps) {
  const Comp = asChild ? Slot.Root : "button";
  return (
    <Comp
      type={asChild ? undefined : (type ?? "button")}
      className={cn(textButtonVariants({ tone }), className)}
      {...props}
    />
  );
}
