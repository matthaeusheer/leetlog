"use client";

import Image from "next/image";
import * as React from "react";
import { cn } from "@/lib/cn";
import { LandingContainer } from "./landing-container";
import {
  keyIndex,
  nextIndex,
  SHOWCASE_INTERVAL_MS,
  SHOWCASE_QUOTE,
  SHOWCASE_VIEWS,
} from "./showcase-data";

/** The frame's width at full landing width: 75rem column minus 2 × 2rem gutter. */
const MEDIA_SIZES = "(min-width: 75rem) 71rem, 100vw";

/** A minimal browser window: hairline border, three neutral dots, an address pill. */
function BrowserFrame({ children }: { children: React.ReactNode }) {
  return (
    <div className="overflow-hidden rounded-card border border-gray-6 bg-gray-2">
      <div className="grid h-8 grid-cols-3 items-center border-b border-gray-6 px-3">
        <div className="flex gap-2" aria-hidden="true">
          <span className="size-3 rounded-full bg-gray-6" />
          <span className="size-3 rounded-full bg-gray-6" />
          <span className="size-3 rounded-full bg-gray-6" />
        </div>
        <div
          className="justify-self-center rounded-full bg-gray-3 px-3 text-12 text-gray-10"
          aria-hidden="true"
        >
          leetlog.io
        </div>
      </div>
      {children}
    </div>
  );
}

/** True while the user asks for less motion; the carousel then never turns by itself. */
function usePrefersReducedMotion() {
  const [reduced, setReduced] = React.useState(true);
  React.useEffect(() => {
    const query = window.matchMedia("(prefers-reduced-motion: reduce)");
    const update = () => setReduced(query.matches);
    update();
    query.addEventListener("change", update);
    return () => query.removeEventListener("change", update);
  }, []);
  return reduced;
}

/** True while `ref`'s element is on screen and the tab is visible. */
function useOnScreen(ref: React.RefObject<Element | null>) {
  const [intersecting, setIntersecting] = React.useState(false);
  const [tabVisible, setTabVisible] = React.useState(true);
  React.useEffect(() => {
    const element = ref.current;
    if (!element) return;
    const observer = new IntersectionObserver(([entry]) => setIntersecting(entry.isIntersecting), {
      threshold: 0.4,
    });
    observer.observe(element);
    const onVisibility = () => setTabVisible(document.visibilityState === "visible");
    onVisibility();
    document.addEventListener("visibilitychange", onVisibility);
    return () => {
      observer.disconnect();
      document.removeEventListener("visibilitychange", onVisibility);
    };
  }, [ref]);
  return intersecting && tabVisible;
}

/**
 * "See it in action" (the hero's `#product-shot` anchor): the Dashboard and
 * the Graph in one browser frame, switching every few seconds, with a dot per
 * view and a quote underneath. It only turns while on screen, the tab is
 * visible, nothing inside is hovered or focused, and motion is allowed. All
 * views are stacked in one grid cell, so the frame never changes size.
 */
export function Showcase() {
  const [active, setActive] = React.useState(0);
  const [held, setHeld] = React.useState(false);
  const sectionRef = React.useRef<HTMLDivElement>(null);
  const tabRefs = React.useRef<(HTMLButtonElement | null)[]>([]);
  const onScreen = useOnScreen(sectionRef);
  const reduced = usePrefersReducedMotion();
  const turning = onScreen && !held && !reduced;
  const count = SHOWCASE_VIEWS.length;

  // Keyed on `active`, so choosing a view by hand restarts the full interval.
  // biome-ignore lint/correctness/useExhaustiveDependencies: `active` restarts the timer on purpose
  React.useEffect(() => {
    if (!turning) return;
    const timer = window.setTimeout(
      () => setActive((index) => nextIndex(index, count)),
      SHOWCASE_INTERVAL_MS,
    );
    return () => window.clearTimeout(timer);
  }, [turning, active, count]);

  function onTabKeyDown(event: React.KeyboardEvent, index: number) {
    const target = keyIndex(event.key, index, count);
    if (target === null) return;
    event.preventDefault();
    setActive(target);
    tabRefs.current[target]?.focus();
  }

  return (
    <section id="product-shot" aria-labelledby="showcase-title" className="py-16">
      <LandingContainer>
        <h2 id="showcase-title" className="font-semibold text-20 text-gray-12 tracking-tight">
          See it in action
        </h2>
        <div
          ref={sectionRef}
          className="mt-6"
          onPointerEnter={() => setHeld(true)}
          onPointerLeave={() => setHeld(false)}
          onFocusCapture={() => setHeld(true)}
          onBlurCapture={() => setHeld(false)}
        >
          <BrowserFrame>
            <div className="grid">
              {SHOWCASE_VIEWS.map((view, index) => (
                <div
                  key={view.id}
                  id={`showcase-panel-${view.id}`}
                  role="tabpanel"
                  aria-labelledby={`showcase-tab-${view.id}`}
                  aria-hidden={index !== active}
                  className={cn(
                    "col-start-1 row-start-1 transition-opacity duration-500 motion-reduce:transition-none",
                    index === active ? "opacity-100" : "pointer-events-none opacity-0",
                  )}
                >
                  <Image
                    src={view.src}
                    alt={view.alt}
                    width={view.width}
                    height={view.height}
                    sizes={MEDIA_SIZES}
                    quality={85}
                    loading="lazy"
                    className="block h-auto w-full"
                  />
                </div>
              ))}
            </div>
          </BrowserFrame>
          <div role="tablist" aria-label="Product views" className="mt-4 flex justify-center">
            {SHOWCASE_VIEWS.map((view, index) => (
              <button
                key={view.id}
                ref={(element) => {
                  tabRefs.current[index] = element;
                }}
                id={`showcase-tab-${view.id}`}
                type="button"
                role="tab"
                aria-selected={index === active}
                aria-controls={`showcase-panel-${view.id}`}
                aria-label={`Show the ${view.label}`}
                tabIndex={index === active ? 0 : -1}
                onClick={() => setActive(index)}
                onKeyDown={(event) => onTabKeyDown(event, index)}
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
        </div>
        <figure className="mx-auto mt-10 max-w-2xl text-center">
          <blockquote className="text-balance font-medium text-20 text-gray-12 tracking-tight">
            <p>&ldquo;{SHOWCASE_QUOTE.text}&rdquo;</p>
          </blockquote>
          <figcaption className="mt-3 text-14 text-gray-10">{SHOWCASE_QUOTE.author}</figcaption>
        </figure>
      </LandingContainer>
    </section>
  );
}
