/**
 * The content script on LeetLog's own origin (#512): answers the Import page's ping, and on
 * start asks the background to read the history over the `import` port, handing its news to the
 * page. Only this page's own messages count (`page-bridge.ts`); nothing else on LeetLog is read.
 */

import type { SiteProgress } from "@/lib/import/bridge";
import { FROM_EXTENSION } from "@/lib/import/bridge";
import { IMPORT_PORT, pageRequest, toPage, whenLost } from "./page-bridge";

let port: chrome.runtime.Port | null = null;
/** The sites as last told, while a read was asked for; null when none was. */
let lastSites: SiteProgress[] | null = null;

const post = (message: object) => window.postMessage(message, location.origin);

function connect(): chrome.runtime.Port | null {
  if (port) return port;
  try {
    const opened = chrome.runtime.connect({ name: IMPORT_PORT });
    opened.onMessage.addListener((news: unknown) => {
      const message = toPage(news);
      if (!message) return;
      if (message.type !== "ready") lastSites = message.sites;
      post(message);
    });
    // The worker stopped or the Extension was reloaded: the next start connects again.
    opened.onDisconnect.addListener(() => {
      if (port === opened) port = null;
      // Mid-read: the page offers Retry instead of reading forever.
      const lost = lastSites && whenLost(lastSites);
      lastSites = null;
      if (lost) post(lost);
    });
    port = opened;
    return opened;
  } catch {
    // Orphaned: the Extension was reloaded or removed since this page loaded.
    return null;
  }
}

/** False once the Extension was reloaded or removed since this page loaded (orphaned script). */
const alive = () => Boolean(chrome.runtime?.id);

function start() {
  // Twice: the port may have closed before its onDisconnect ran.
  for (let tries = 0; tries < 2; tries++) {
    const opened = connect();
    if (!opened) break;
    try {
      opened.postMessage({ type: "start" });
      lastSites = [];
      return;
    } catch {
      port = null;
    }
  }
  // Nothing answers: the page offers Retry.
  post({
    source: FROM_EXTENSION,
    type: "progress",
    sites: [
      { site: "leetcode", state: "failed", read: 0 },
      { site: "neetcode", state: "failed", read: 0 },
    ],
  });
}

window.addEventListener("message", (event) => {
  const request = pageRequest(event, window, location.origin);
  // An orphaned script stays silent: the page asks to reload instead of waiting forever.
  if (!request || !alive()) return;
  if (request === "ping") post({ source: FROM_EXTENSION, type: "ready" });
  else start();
});
