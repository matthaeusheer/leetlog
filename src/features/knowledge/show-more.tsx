"use client";

import { TextButton } from "@/components/ui/text-button";

/**
 * The one way a card shows its less-needed parts: in place, keeping the card in view (the columns
 * reflow with its height). `hint` says what is hidden ("why, trap").
 */
export function ShowMore({
  expanded,
  onToggle,
  controls,
  what,
  hint,
}: {
  expanded: boolean;
  onToggle: (expanded: boolean) => void;
  controls: string;
  /** The item's name, for screen readers. */
  what: string;
  hint?: string;
}) {
  return (
    <TextButton
      aria-expanded={expanded}
      aria-controls={controls}
      onClick={(event) => {
        onToggle(!expanded);
        const card = event.currentTarget.closest("article");
        requestAnimationFrame(() => card?.scrollIntoView({ block: "nearest" }));
      }}
      className="self-start text-left text-13"
    >
      {expanded ? "Show less" : "Show more"}
      <span className="sr-only"> of {what}</span>
      {!expanded && hint ? <span className="text-fg-subtle">: {hint}</span> : null}
    </TextButton>
  );
}
