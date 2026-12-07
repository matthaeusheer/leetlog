import { cva, type VariantProps } from "class-variance-authority";
import { Slot } from "radix-ui";
import type * as React from "react";
import { cn } from "@/lib/cn";

const buttonVariants = cva(
  "inline-flex shrink-0 cursor-pointer select-none items-center justify-center gap-2 whitespace-nowrap rounded-control font-medium transition-colors duration-150 ease-out disabled:pointer-events-none disabled:opacity-50 [&_svg]:size-4 [&_svg]:shrink-0",
  {
    variants: {
      variant: {
        primary: "bg-inverse text-fg-inverse hover:bg-inverse-hover",
        secondary: "border border-line bg-canvas text-fg hover:border-line-strong hover:bg-element",
        ghost: "text-fg-muted hover:bg-element-hover hover:text-fg",
        danger: "text-danger hover:bg-danger-subtle",
      },
      size: {
        sm: "h-6 px-2 text-12",
        md: "h-8 px-3 text-14",
        icon: "size-8",
        "icon-sm": "size-6",
        // A 44px phone tap target: a 20px icon, the focus ring inside (sheet edges clip it).
        "icon-tap": "size-tap focus-visible:-outline-offset-2 [&_svg]:size-5",
      },
    },
    defaultVariants: { variant: "secondary", size: "md" },
  },
);

export type ButtonProps = React.ComponentProps<"button"> &
  VariantProps<typeof buttonVariants> & { asChild?: boolean };

export function Button({ className, variant, size, asChild, type, ...props }: ButtonProps) {
  const Comp = asChild ? Slot.Root : "button";
  return (
    <Comp
      type={asChild ? undefined : (type ?? "button")}
      className={cn(buttonVariants({ variant, size }), className)}
      {...props}
    />
  );
}

export { buttonVariants };
