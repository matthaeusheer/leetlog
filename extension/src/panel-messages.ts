/**
 * The in-page Log panel's frame and the content script around it talk by `postMessage`, each to
 * the other's named origin (`page/page-panel.ts`, `panel/chrome.ts`). Each side writes its
 * messages and reads the other's here; what arrives is untrusted data.
 */
import { isObject } from "./is-object";

/** Panel → content script. `height`: the panel's content, in CSS pixels, for its frame. */
export type PanelMessage =
  | { type: "close" }
  | { type: "saved" }
  | { type: "height"; height: number }
  /** Answers `flush`: what was typed is in session storage. */
  | { type: "flushed" };

/** Content script → panel. `flush`: the toolbar popup opens; store what was typed. */
export type PageMessage = { type: "flush" };

const PANEL = "leetlog-panel";
const PAGE = "leetlog-page";

/** Taller than any screen: a height beyond it is not a real one. */
const MAX_HEIGHT = 10_000;

export const panelMessage = (message: PanelMessage) => ({ source: PANEL, ...message });
export const pageMessage = (message: PageMessage) => ({ source: PAGE, ...message });

export function readPanelMessage(data: unknown): PanelMessage | null {
  if (!isObject(data) || data.source !== PANEL) return null;
  const { type, height } = data;
  if (type === "close" || type === "saved" || type === "flushed") return { type };
  if (
    type === "height" &&
    typeof height === "number" &&
    Number.isFinite(height) &&
    height >= 0 &&
    height <= MAX_HEIGHT
  )
    return { type, height };
  return null;
}

export function readPageMessage(data: unknown): PageMessage | null {
  return isObject(data) && data.source === PAGE && data.type === "flush" ? { type: "flush" } : null;
}
