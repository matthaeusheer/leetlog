/**
 * The import's ties to the browser in the background worker (#512): the `import` port from the
 * LeetLog content script, and a leetcode.com tab to fetch in: an open one whose content script
 * answers, else a new inactive one, closed when done. No `tabs` permission: the leetcode.com host
 * permission lets `tabs.query` match its URL.
 */

import { isObject } from "../is-object";
import { PROBLEM_TABLE } from "../problem-table/lookup";
import { SITE_ORIGINS } from "../sites";
import { historyCache } from "./history-cache";
import { importer, type LeetcodeTab } from "./importer";
import type { LeetcodePage } from "./leetcode-reader";
import { IMPORT_PORT, type ImportNews } from "./page-bridge";
import type { TabFetch } from "./tab-fetch";

/** How long a new tab may take until its content script answers. */
const TAB_READY_MS = 30_000;
const TAB_POLL_MS = 500;

const sleep = (ms: number) => new Promise<void>((resolve) => setTimeout(resolve, ms));

const askTab = (tabId: number, message: TabFetch): Promise<unknown> =>
  chrome.tabs.sendMessage(tabId, message);

async function answers(tabId: number): Promise<boolean> {
  try {
    return (await askTab(tabId, { type: "import-ping" })) === true;
  } catch {
    // No content script there (opened before the Extension was installed or reloaded).
    return false;
  }
}

function leetcodeTab(tabId: number, ours: boolean): LeetcodeTab {
  return {
    async fetchPage(offset) {
      const page = await askTab(tabId, { type: "import-page", offset });
      if (!isObject(page) || typeof page.status !== "number") throw new Error("no answer");
      return page as LeetcodePage;
    },
    async close() {
      if (ours) await chrome.tabs.remove(tabId);
    },
  };
}

async function openLeetcode(): Promise<LeetcodeTab | null> {
  const open = await chrome.tabs.query({ url: `${SITE_ORIGINS.leetcode}/*` });
  for (const tab of open) {
    if (tab.id !== undefined && !tab.discarded && (await answers(tab.id)))
      return leetcodeTab(tab.id, false);
  }
  // Never a problem page: opening one uploads replay events (research doc).
  const created = await chrome.tabs.create({ url: `${SITE_ORIGINS.leetcode}/`, active: false });
  if (created.id === undefined) return null;
  for (let waited = 0; waited < TAB_READY_MS; waited += TAB_POLL_MS) {
    await sleep(TAB_POLL_MS);
    if (await answers(created.id)) return leetcodeTab(created.id, true);
  }
  await chrome.tabs.remove(created.id).catch(() => {});
  return null;
}

export function installImport(leetlogOrigin: string) {
  const reader = importer({
    openLeetcode: () => openLeetcode().catch(() => null),
    cache: historyCache(
      {
        get: (key) => chrome.storage.local.get(key),
        set: (items) => chrome.storage.local.set(items),
        remove: (key) => chrome.storage.local.remove(key),
      },
      () => Date.now(),
    ),
    sleep,
    now: () => Date.now(),
    newId: () => crypto.randomUUID(),
    facts: (slug) => PROBLEM_TABLE.byLeetcodeSlug(slug),
  });

  chrome.runtime.onConnect.addListener((port) => {
    // Only this Extension's content script on LeetLog's own origin.
    const sender = port.sender;
    if (port.name !== IMPORT_PORT || sender?.id !== chrome.runtime.id) return;
    if (sender.origin !== leetlogOrigin) return port.disconnect();
    let open = true;
    const send = (news: ImportNews) => {
      if (!open) return;
      try {
        port.postMessage(news);
      } catch {
        open = false;
      }
    };
    port.onMessage.addListener((message: unknown) => {
      if (isObject(message) && message.type === "start") void reader.start(send);
    });
    port.onDisconnect.addListener(() => {
      open = false;
      reader.leave(send);
    });
  });
}
