/**
 * The Log panel in a problem page: the panel's extension page in an iframe, inside a closed
 * shadow root at the page's right edge, so neither the site's CSS nor its scripts reach it.
 */
import type { ProblemFacts } from "@/lib/extension/problem-facts";
import { isObject } from "../is-object";
import type { Prefill } from "../problem-state";

const SLIDE_MS = 200;

// LeetLog's tokens (src/styles/tokens.css): gray-1, gray-6, --shadow-color, --ease-out. Copied:
// the drawer lives in another site's page, where LeetLog's stylesheet is not loaded. The shadow
// is --shadow-popover's, turned to the left edge (a sheet over the page, as dialog.tsx's).
const STYLE = `
:host { all: initial; }
.drawer {
  position: fixed; top: 0; right: 0; bottom: 0;
  width: min(400px, 100vw); height: 100vh; height: 100dvh;
  box-sizing: border-box;
  background: #fcfcfc;
  border-left: 1px solid #d9d9d9;
  box-shadow: -8px 0 24px -4px rgb(0 0 0 / 0.12);
  transform: translateX(100%);
  transition: transform ${SLIDE_MS}ms cubic-bezier(0.16, 1, 0.3, 1);
}
.drawer.open { transform: none; }
iframe { display: block; width: 100%; height: 100%; border: 0; }
@media (prefers-color-scheme: dark) {
  .drawer { background: #111111; border-left-color: #3a3a3a; box-shadow: -8px 0 24px -4px rgb(0 0 0 / 0.5); }
}
@media (prefers-reduced-motion: reduce) { .drawer { transition: none; } }
`;

type Open = {
  key: string;
  host: HTMLElement;
  drawer: HTMLElement;
  frame: HTMLIFrameElement;
  /** Focused before the panel opened: focused again when it closes. */
  returnTo: Element | null;
};

const reducedMotion = () => window.matchMedia("(prefers-reduced-motion: reduce)").matches;

/**
 * One drawer per page; it closes when the panel asks (Esc, Close) and passes on its Save
 * (`onSaved`, with the problem's key).
 */
export function createDrawer({ onSaved }: { onSaved: (key: string) => void }) {
  let open: Open | null = null;
  const panelOrigin = new URL(chrome.runtime.getURL("")).origin;

  function close() {
    if (!open) return;
    const { host, drawer, returnTo } = open;
    open = null;
    drawer.classList.remove("open");
    setTimeout(() => host.remove(), reducedMotion() ? 0 : SLIDE_MS);
    if (returnTo instanceof HTMLElement && returnTo.isConnected) returnTo.focus();
  }

  window.addEventListener("message", (event) => {
    // Only the panel in this drawer: an extension page of this Extension.
    if (!open || event.origin !== panelOrigin || event.source !== open.frame.contentWindow) return;
    const data: unknown = event.data;
    if (!isObject(data) || data.source !== "leetlog-panel") return;
    if (data.type === "close") close();
    else if (data.type === "saved") onSaved(open.key);
  });

  return {
    /**
     * Opens the panel on a problem. Already open on it: nothing changes, so typed text stays
     * (the panel keeps a draft per problem anyway).
     */
    show(facts: ProblemFacts, key: string, prefill: Prefill) {
      if (open?.key === key) return;
      const returnTo = open ? open.returnTo : document.activeElement;
      open?.host.remove();

      const host = document.createElement("leetlog-panel");
      host.setAttribute("role", "dialog");
      host.setAttribute("aria-label", "Log an attempt");
      host.style.cssText = "all:initial;position:fixed;top:0;right:0;z-index:2147483647;";
      const shadow = host.attachShadow({ mode: "closed" });
      const style = document.createElement("style");
      style.textContent = STYLE;
      const drawer = document.createElement("div");
      drawer.className = "drawer";
      const frame = document.createElement("iframe");
      frame.title = "LeetLog";
      const params = new URLSearchParams({
        mode: "drawer",
        facts: JSON.stringify(facts),
        prefill: JSON.stringify(prefill),
      });
      frame.src = chrome.runtime.getURL(`panel.html?${params}`);
      // The panel focuses its Reflection; the frame takes the keyboard.
      frame.addEventListener("load", () => frame.focus(), { once: true });
      drawer.append(frame);
      shadow.append(style, drawer);
      document.documentElement.append(host);
      open = { key, host, drawer, frame, returnTo };
      // From off-screen to in place on the next frame: slides in.
      requestAnimationFrame(() => requestAnimationFrame(() => drawer.classList.add("open")));
    },
  };
}
