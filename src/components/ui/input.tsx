import type * as React from "react";
import { cn } from "@/lib/cn";

export const fieldClass =
  "w-full rounded-control border border-line bg-canvas px-3 text-16 text-fg transition-colors duration-150 ease-out placeholder:text-fg-faint hover:border-line-strong focus:border-accent focus:outline-none focus-visible:outline-none disabled:opacity-50 sm:text-14";

export function Input({ className, ...props }: React.ComponentProps<"input">) {
  return <input className={cn(fieldClass, "h-8", className)} {...props} />;
}

type TextareaProps = React.ComponentProps<"textarea"> & {
  /** Insert 4 spaces on Tab instead of moving focus (code editing). */
  tabIndents?: boolean;
  mono?: boolean;
};

export function Textarea({ className, tabIndents, mono, onKeyDown, ...props }: TextareaProps) {
  return (
    <textarea
      className={cn(fieldClass, "py-2", mono && "font-mono text-16 sm:text-13", className)}
      spellCheck={mono ? false : undefined}
      onKeyDown={(event) => {
        if (tabIndents && event.key === "Tab" && !event.shiftKey) {
          event.preventDefault();
          const target = event.currentTarget;
          const { selectionStart, selectionEnd, value } = target;
          target.setRangeText("    ", selectionStart, selectionEnd, "end");
          target.dispatchEvent(new Event("input", { bubbles: true }));
          // Keep React's controlled value in sync.
          props.onChange?.({
            ...event,
            target,
            currentTarget: target,
          } as unknown as React.ChangeEvent<HTMLTextAreaElement>);
          void value;
        }
        onKeyDown?.(event);
      }}
      {...props}
    />
  );
}

export function Label({ className, ...props }: React.ComponentProps<"label">) {
  // biome-ignore lint/a11y/noLabelWithoutControl: generic primitive; callers pass htmlFor or nest the control
  return <label className={cn("font-medium text-12 text-fg-muted", className)} {...props} />;
}
