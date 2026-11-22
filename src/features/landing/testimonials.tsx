import type * as React from "react";
import { cn } from "@/lib/cn";
import { LandingContainer } from "./landing-container";
import { type Testimonial, testimonials, visibleTestimonials } from "./testimonials-data";

/** Loop length per card, so columns of any length move at a steady pace. */
const SECONDS_PER_CARD = { slow: 9, fast: 6.5 };
/** Fewest cards in one loop, so a copy is always taller than the wall (`h-wall`). */
const MIN_LOOP_CARDS = 8;

function initials(name: string) {
  return name
    .split(/\s+/)
    .map((part) => part.charAt(0))
    .join("")
    .slice(0, 2)
    .toUpperCase();
}

function TestimonialCard({ testimonial }: { testimonial: Testimonial }) {
  return (
    <figure className="flex flex-col gap-3 rounded-card border border-gray-6 bg-gray-2 p-4">
      <figcaption className="flex items-center gap-3">
        <span
          aria-hidden
          className="flex size-8 shrink-0 items-center justify-center rounded-full bg-gray-4 font-medium text-12 text-gray-11"
        >
          {initials(testimonial.name)}
        </span>
        <span className="flex min-w-0 flex-col">
          <span className="truncate font-medium text-14 text-gray-12">{testimonial.name}</span>
          <span className="truncate text-13 text-gray-10">@{testimonial.handle}</span>
        </span>
      </figcaption>
      <blockquote className="text-14 text-gray-11">{testimonial.quote}</blockquote>
    </figure>
  );
}

/** Deal the quotes round-robin into `count` columns. */
function columnsOf(shown: readonly Testimonial[], count: number) {
  const columns: Testimonial[][] = Array.from({ length: count }, () => []);
  shown.forEach((testimonial, index) => {
    columns[index % count].push(testimonial);
  });
  return columns;
}

/**
 * One column that drifts upward in an endless loop (after supabase.com): the
 * list is rendered twice and the column moves up by exactly one copy. Cards
 * are spaced with padding, not gap, so both copies are the same height.
 * Pauses on hover; static under reduced motion, without the copy.
 */
function ScrollingColumn({ items, pace }: { items: Testimonial[]; pace: "slow" | "fast" }) {
  // Short columns repeat within a copy so the loop never shows a gap; repeats
  // are hidden from screen readers and under reduced motion.
  const repeats = Math.max(1, Math.ceil(MIN_LOOP_CARDS / items.length));
  const loop = Array.from({ length: repeats }, (_, round) =>
    items.map((testimonial) => ({ testimonial, round })),
  ).flat();
  const list = (copy: boolean) => (
    <ul aria-hidden={copy || undefined} className={cn(copy && "motion-reduce:hidden")}>
      {loop.map(({ testimonial, round }) => (
        <li
          key={`${testimonial.handle}-${round}`}
          aria-hidden={(!copy && round > 0) || undefined}
          className={cn("pb-4", round > 0 && "motion-reduce:hidden")}
        >
          <TestimonialCard testimonial={testimonial} />
        </li>
      ))}
    </ul>
  );
  return (
    <div
      className="animate-scroll-up"
      style={
        { "--scroll-duration": `${loop.length * SECONDS_PER_CARD[pace]}s` } as React.CSSProperties
      }
    >
      {list(false)}
      {list(true)}
    </div>
  );
}

/** The wall at one column count; neighbouring columns alternate slow and fast. */
function Wall({
  shown,
  count,
  className,
}: {
  shown: readonly Testimonial[];
  count: 1 | 2 | 3;
  className: string;
}) {
  return (
    <div
      className={cn(
        "grid items-start gap-4 motion-safe:h-wall motion-safe:overflow-hidden motion-safe:mask-fade-y",
        count === 3 ? "grid-cols-3" : count === 2 ? "grid-cols-2" : "grid-cols-1",
        className,
      )}
    >
      {columnsOf(shown, count).map((items, index) => (
        <ScrollingColumn
          key={items[0]?.handle ?? index}
          items={items}
          pace={index % 2 ? "fast" : "slow"}
        />
      ))}
    </div>
  );
}

/**
 * A wall of short quotes from people using LeetLog, in slowly scrolling columns.
 * Launch guard: only verified quotes show outside `next dev`; with none, the
 * whole section is omitted (see `testimonials-data.ts`).
 */
export function Testimonials() {
  const shown = visibleTestimonials(testimonials, process.env.NODE_ENV);
  if (shown.length === 0) return null;
  return (
    <section id="testimonials" aria-labelledby="testimonials-title" className="py-16">
      <LandingContainer className="flex flex-col gap-8">
        <h2 id="testimonials-title" className="font-medium text-20 text-gray-12 tracking-tight">
          Notes from the grind
        </h2>
        {/* One wall per breakpoint (3 / 2 / 1 columns); the hidden ones are display: none. */}
        <Wall shown={shown} count={1} className="sm:hidden" />
        <Wall shown={shown} count={2} className="hidden sm:grid lg:hidden" />
        <Wall shown={shown} count={3} className="hidden lg:grid" />
      </LandingContainer>
    </section>
  );
}
