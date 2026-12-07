/**
 * The import's ties to the browser in the background worker (#512, #513): the `import` port from
 * the LeetLog content script, and a leetcode.com and a neetcode.io tab to fetch in: an open one
 * whose content script answers, else a new inactive one, closed when done. No `tabs` permission:
 * the sites' host permissions let `tabs.query` match their URLs.
 */

import type { ProblemSite } from "@/lib/extension/problem-facts";
import { isObject } from "../is-object";
import type { StorageArea } from "../panel/drafts";
import { PROBLEM_TABLE } from "../problem-table/lookup";
import { SITE_ORIGINS } from "../sites";
import { historyCache } from "./history-cache";
import { importer, type LeetcodeTab, type NeetcodeTab } from "./importer";
import { bridgeOpenTabs } from "./open-tabs";
import { IMPORT_PORT, type ImportNews } from "./page-bridge";
import { TAB_ANSWER_MS, type TabFetch, withinTime } from "./tab-fetch";

/** How long a new tab may take until its content script answers. */
const TAB_READY_MS = 30_000;
const TAB_POLL_MS = 500;

const sleep = (ms: number) => new Promise<void>((resolve) => setTimeout(resolve, ms));

const askTab = (tabId: number, message: TabFetch): Promise<unknown> =>
  withinTime(chrome.tabs.sendMessage(tabId, message), TAB_ANSWER_MS);

async function answers(tabId: number): Promise<boolean> {
  try {
    return (await askTab(tabId, { type: "import-ping" })) === true;
  } catch {
    // No content script there (opened before the Extension was installed or reloaded).
    return false;
  }
}

/**
 * The site's tab to fetch in: an open one whose content script answers, else a new inactive one
 * on the home page. Never a problem page: opening one uploads replay events (research doc).
 */
async function openTab(site: ProblemSite): Promise<{ tabId: number; ours: boolean } | null> {
  const open = await chrome.tabs.query({ url: `${SITE_ORIGINS[site]}/*` });
  for (const tab of open) {
    if (tab.id !== undefined && !tab.discarded && (await answers(tab.id)))
      return { tabId: tab.id, ours: false };
  }
  const created = await chrome.tabs.create({ url: `${SITE_ORIGINS[site]}/`, active: false });
  if (created.id === undefined) return null;
  for (let waited = 0; waited < TAB_READY_MS; waited += TAB_POLL_MS) {
    await sleep(TAB_POLL_MS);
    if (await answers(created.id)) return { tabId: created.id, ours: true };
  }
  await chrome.tabs.remove(created.id).catch(() => {});
  return null;
}

/** Closes the tab if the import opened it. */
const closer = (tabId: number, ours: boolean) => async () => {
  if (ours) await chrome.tabs.remove(tabId);
};

/** The site's answer as the tab sent it (status and body); throws when the tab did not answer. */
function answered(value: unknown): { status: number; body: unknown } {
  if (!isObject(value) || typeof value.status !== "number") throw new Error("no answer");
  return { status: value.status, body: value.body };
}

async function openLeetcode(): Promise<LeetcodeTab | null> {
  const tab = await openTab("leetcode");
  if (!tab) return null;
  return {
    fetchPage: async (offset) => answered(await askTab(tab.tabId, { type: "import-page", offset })),
    close: closer(tab.tabId, tab.ours),
  };
}

/** NeetCode's token stays in the tab: the background only says which read call to make. */
async function openNeetcode(): Promise<NeetcodeTab | null> {
  const tab = await openTab("neetcode");
  if (!tab) return null;
  return {
    call: async (call) => answered(await askTab(tab.tabId, { type: "import-neetcode", call })),
    close: closer(tab.tabId, tab.ours),
  };
}

const local: StorageArea = {
  get: (key) => chrome.storage.local.get(key),
  set: (items) => chrome.storage.local.set(items),
  remove: (key) => chrome.storage.local.remove(key),
};

export function installImport(leetlogOrigin: string) {
  const reader = importer({
    openLeetcode: () => openLeetcode().catch(() => null),
    openNeetcode: () => openNeetcode().catch(() => null),
    caches: {
      leetcode: historyCache(local, () => Date.now(), "leetcode"),
      neetcode: historyCache(local, () => Date.now(), "neetcode"),
    },
    sleep,
    now: () => Date.now(),
    newId: () => crypto.randomUUID(),
    every: (ms, beat) => {
      const timer = setInterval(beat, ms);
      return () => clearInterval(timer);
    },
    facts: (site, slug) =>
      site === "leetcode" ? PROBLEM_TABLE.byLeetcodeSlug(slug) : PROBLEM_TABLE.byNeetcodeSlug(slug),
  });

  // Installed or updated while LeetLog is open (any page: Import is often reached from Settings
  // without a load): start the Import bridge in those tabs, no reload (`open-tabs.ts`).
  chrome.runtime.onInstalled.addListener(({ reason }) =>
    bridgeOpenTabs(
      {
        query: (url) => chrome.tabs.query({ url }),
        inject: async (tabId) => {
          await chrome.scripting.executeScript({ target: { tabId }, files: ["import-bridge.js"] });
        },
      },
      leetlogOrigin,
      reason,
    ),
  );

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
