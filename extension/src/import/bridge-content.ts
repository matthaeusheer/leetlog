/**
 * The content script on LeetLog's own origin (#512): answers the Import page's ping, and on
 * start asks the background to read the history over the `import` port, handing its news to the
 * page. Only this page's own messages count (`page-bridge.ts`); nothing else on LeetLog is read.
 */
import { FROM_EXTENSION } from "@/lib/import/bridge";
import { IMPORT_PORT, pageRequest, toPage } from "./page-bridge";

let port: chrome.runtime.Port | null = null;

const post = (message: object) => window.postMessage(message, location.origin);

function connect(): chrome.runtime.Port | null {
  if (port) return port;
  try {
    const opened = chrome.runtime.connect({ name: IMPORT_PORT });
    opened.onMessage.addListener((news: unknown) => {
      const message = toPage(news);
      if (message) post(message);
    });
    // The worker stopped or the Extension was reloaded: the next start connects again.
    opened.onDisconnect.addListener(() => {
      if (port === opened) port = null;
    });
    port = opened;
    return opened;
  } catch {
    // Orphaned: the Extension was reloaded or removed since this page loaded.
    return null;
  }
}

window.addEventListener("message", (event) => {
  const request = pageRequest(event, window, location.origin);
  if (request === "ping") post({ source: FROM_EXTENSION, type: "ready" });
  if (request === "start") {
    try {
      connect()?.postMessage({ type: "start" });
    } catch {
      port = null;
      connect()?.postMessage({ type: "start" });
    }
  }
});
