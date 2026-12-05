"use client";

import * as React from "react";

/** True while the user asks for less motion; landing animations then hold still. */
export function usePrefersReducedMotion() {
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
export function useOnScreen(ref: React.RefObject<Element | null>) {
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
