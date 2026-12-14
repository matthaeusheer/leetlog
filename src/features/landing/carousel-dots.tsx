"use client";

import * as React from "react";
import { cn } from "@/lib/cn";
import { keyIndex } from "./showcase-data";

/**
 * A landing carousel's dots: one tab per slide (arrow keys, Home and End move between them).
 * Each slide's panel is `${idPrefix}-panel-${id}`, labelled by its tab.
 */
export function CarouselDots({
  idPrefix,
  slides,
  active,
  onChange,
  label,
  className,
}: {
  idPrefix: string;
  slides: readonly { id: string; label: string }[];
  active: number;
  onChange: (index: number) => void;
  /** The tablist's name, e.g. "Product views". */
  label: string;
  className?: string;
}) {
  const tabRefs = React.useRef<(HTMLButtonElement | null)[]>([]);

  function onKeyDown(event: React.KeyboardEvent, index: number) {
    const target = keyIndex(event.key, index, slides.length);
    if (target === null) return;
    event.preventDefault();
    onChange(target);
    tabRefs.current[target]?.focus();
  }

  return (
    <div role="tablist" aria-label={label} className={cn("flex justify-center", className)}>
      {slides.map((slide, index) => (
        <button
          key={slide.id}
          ref={(element) => {
            tabRefs.current[index] = element;
          }}
          id={`${idPrefix}-tab-${slide.id}`}
          type="button"
          role="tab"
          aria-selected={index === active}
          aria-controls={`${idPrefix}-panel-${slide.id}`}
          aria-label={`Show the ${slide.label}`}
          tabIndex={index === active ? 0 : -1}
          onClick={() => onChange(index)}
          onKeyDown={(event) => onKeyDown(event, index)}
          className="group flex size-8 items-center justify-center rounded-full focus-visible:outline-2 focus-visible:outline-gray-12 focus-visible:outline-offset-2"
        >
          <span
            aria-hidden="true"
            className={cn(
              "size-2 rounded-full transition-colors group-hover:bg-gray-11",
              index === active ? "bg-gray-12" : "bg-gray-7",
            )}
          />
        </button>
      ))}
    </div>
  );
}
