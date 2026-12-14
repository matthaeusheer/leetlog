/** The in-page panel reports its content height, so the content script fits the frame to it. */
import { naturalHeight } from "../card-size";
import { tellPage } from "./chrome";

/** Marks a region that scrolls when the frame is shorter than the content. */
export const SCROLLS = { "data-scroll": "" } as const;

/** Reports the height now and on every change, once per frame, only when it changed. */
export function reportHeight(root: HTMLElement) {
  let last = -1;
  let scheduled = false;
  let watched = new Set<Element>();
  const measure = () => {
    scheduled = false;
    const scrollers = [...root.querySelectorAll<HTMLElement>("[data-scroll]")];
    // Content in a scrolling region can grow while the region keeps its size: watch it too.
    const content = new Set(scrollers.flatMap((scroller) => [...scroller.children]));
    for (const child of watched) if (!content.has(child)) sizes.unobserve(child);
    for (const child of content) if (!watched.has(child)) sizes.observe(child);
    watched = content;
    const height = naturalHeight(root.scrollHeight, scrollers);
    if (height === last) return;
    last = height;
    tellPage({ type: "height", height });
  };
  const schedule = () => {
    if (scheduled) return;
    scheduled = true;
    requestAnimationFrame(measure);
  };
  const sizes = new ResizeObserver(schedule);
  sizes.observe(root);
  new MutationObserver(schedule).observe(root, {
    subtree: true,
    childList: true,
    characterData: true,
  });
  schedule();
}
