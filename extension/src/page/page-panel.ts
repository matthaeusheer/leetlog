/**
 * The in-page Log panel: the panel's extension page in an iframe, inside a closed shadow root, as
 * a card at the page's top right, so neither the site's CSS nor its scripts reach it. The panel
 * reports its content height; the frame takes it, up to the viewport.
 */
import type { ProblemFacts } from "@/lib/extension/problem-facts";
import { CARD_MARGIN, cardHeight } from "../card-size";
import { pageMessage, readPanelMessage } from "../panel-messages";
import type { Prefill } from "../problem-state";

const MOTION_MS = 200;
/** No height from the panel by then (it failed to load): show the card anyway, at full height. */
const SHOW_ANYWAY_MS = 1_500;
/** The panel had this long to store its draft before the popup reads it. */
const FLUSH_MS = 500;

// LeetLog's tokens (src/styles/tokens.css): gray-1, gray-6, --shadow-popover, --radius-card,
// --ease-out. Copied: the card lives in another site's page, where LeetLog's stylesheet is not
// loaded.
const STYLE = `
:host { all: initial; }
.card {
  position: fixed; top: ${CARD_MARGIN}px; right: ${CARD_MARGIN}px;
  width: min(400px, calc(100vw - ${2 * CARD_MARGIN}px));
  overflow: hidden;
  background: #fcfcfc;
  border-radius: 8px;
  box-shadow: 0 0 0 1px #d9d9d9, 0 8px 24px -4px rgb(0 0 0 / 0.12);
  opacity: 0;
  transform: translateY(-8px);
  pointer-events: none;
  transition: opacity ${MOTION_MS}ms cubic-bezier(0.16, 1, 0.3, 1),
    transform ${MOTION_MS}ms cubic-bezier(0.16, 1, 0.3, 1);
}
/* Transparent, not hidden, until then: the frame can take the focus while it loads. */
.card.open { opacity: 1; transform: none; pointer-events: auto; }
iframe { display: block; width: 100%; border: 0; }
@media (prefers-color-scheme: dark) {
  .card { background: #111111; box-shadow: 0 0 0 1px #3a3a3a, 0 8px 24px -4px rgb(0 0 0 / 0.5); }
}
@media (prefers-reduced-motion: reduce) { .card, .card.open { transition: none; } }
`;

type Open = {
  key: string;
  host: HTMLElement;
  card: HTMLElement;
  frame: HTMLIFrameElement;
  /** Focused before the panel opened: focused again when it closes. */
  returnTo: Element | null;
  /** The panel's last reported content height; null until it reports. */
  content: number | null;
  /** Resolves the wait for the panel's `flushed`. */
  flushed: (() => void) | null;
};

const reducedMotion = () => window.matchMedia("(prefers-reduced-motion: reduce)").matches;

/**
 * One in-page panel per page; it closes when the panel asks (Esc, Close) or the toolbar popup
 * opens, and passes on its Save (`onSaved`, with the problem's key).
 */
export function createPagePanel({ onSaved }: { onSaved: (key: string) => void }) {
  let open: Open | null = null;
  const panelOrigin = new URL(chrome.runtime.getURL("")).origin;

  function sizeFrame(panel: Open) {
    const height = cardHeight(panel.content ?? Number.POSITIVE_INFINITY, window.innerHeight);
    panel.frame.style.height = `${height}px`;
  }

  function reveal(panel: Open) {
    if (open !== panel || panel.card.classList.contains("open")) return;
    panel.card.classList.add("open");
  }

  /**
   * Also when the popup closes it: the page's own focus goes back where it was, for when the
   * user returns to the page.
   */
  function close() {
    if (!open) return;
    const { host, card, returnTo } = open;
    open = null;
    card.classList.remove("open");
    setTimeout(() => host.remove(), reducedMotion() ? 0 : MOTION_MS);
    if (returnTo instanceof HTMLElement && returnTo.isConnected) returnTo.focus();
  }

  window.addEventListener("message", (event) => {
    // Only the panel in this card: an extension page of this Extension.
    if (!open || event.origin !== panelOrigin || event.source !== open.frame.contentWindow) return;
    const message = readPanelMessage(event.data);
    if (!message) return;
    const panel = open;
    if (message.type === "close") close();
    else if (message.type === "saved") onSaved(panel.key);
    else if (message.type === "flushed") panel.flushed?.();
    else {
      panel.content = message.height;
      sizeFrame(panel);
      // Sized before it shows: from the first frame at its height, then in on the next frame.
      requestAnimationFrame(() => requestAnimationFrame(() => reveal(panel)));
    }
  });
  window.addEventListener("resize", () => open && sizeFrame(open));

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
      const card = document.createElement("div");
      card.className = "card";
      const frame = document.createElement("iframe");
      frame.title = "LeetLog";
      const params = new URLSearchParams({
        mode: "page",
        facts: JSON.stringify(facts),
        prefill: JSON.stringify(prefill),
      });
      frame.src = chrome.runtime.getURL(`panel.html?${params}`);
      // The panel focuses its Reflection; the frame takes the keyboard.
      frame.addEventListener("load", () => frame.focus(), { once: true });
      card.append(frame);
      shadow.append(style, card);
      document.documentElement.append(host);
      const panel: Open = { key, host, card, frame, returnTo, content: null, flushed: null };
      open = panel;
      sizeFrame(panel);
      setTimeout(() => reveal(panel), SHOW_ANYWAY_MS);
    },

    /**
     * The toolbar popup opens on this tab: the panel stores what was typed (the popup shows the
     * same draft), then closes. Nothing reopens when the popup closes.
     */
    async closeForPopup() {
      const panel = open;
      if (!panel) return;
      // Not reported yet: still loading, nothing typed.
      if (panel.content !== null) {
        const flushed = new Promise<void>((resolve) => {
          panel.flushed = resolve;
          setTimeout(resolve, FLUSH_MS);
        });
        panel.frame.contentWindow?.postMessage(pageMessage({ type: "flush" }), panelOrigin);
        await flushed;
      }
      if (open === panel) close();
    },
  };
}
