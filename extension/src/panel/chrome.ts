/** The panel's ties to the browser: the background worker, session storage, the page around it. */
import { todayIso } from "@/lib/dates";
import type { ProblemFacts } from "@/lib/extension/problem-facts";
import { isObject } from "../is-object";
import { type PanelMessage, panelMessage, readPageMessage } from "../panel-messages";
import { draftKey } from "../problem-key";
import type { Answer, Message, StateMessage, TabMessage, TabProblem } from "../protocol";
import { siteOfOrigin } from "../sites";
import { draftStore, type StorageArea } from "./drafts";
import { readFacts, readPrefill } from "./log-form";

/** The problem page around the in-page panel; null in the popup. */
function pageOrigin(): string | null {
  const parent = window.location.ancestorOrigins?.[0];
  return parent && siteOfOrigin(parent) ? parent : null;
}

/** Tells the content script around the in-page panel (to its origin only, never `"*"`). */
export function tellPage(message: PanelMessage) {
  const parent = pageOrigin();
  if (parent) window.parent.postMessage(panelMessage(message), parent);
}

/** Esc, Close: the content script removes the in-page panel. */
export const closePagePanel = () => tellPage({ type: "close" });

/** An Attempt for the problem was saved: Active time starts again, no reopening today. */
export async function markSaved(facts: ProblemFacts) {
  const message: StateMessage = { type: "saved", key: draftKey(facts), date: todayIso() };
  // The page's own clock too: what it counted went into this Attempt.
  tellPage({ type: "saved" });
  try {
    await chrome.runtime.sendMessage(message);
  } catch {}
}

/** The popup: the problem the active tab is on, with its prefill; null elsewhere. */
export async function activeTabProblem(): Promise<TabProblem | null> {
  try {
    const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
    if (tab?.id === undefined) return null;
    const message: TabMessage = { type: "problem" };
    // Rejects where no content script listens (any other page).
    const answer: unknown = await chrome.tabs.sendMessage(tab.id, message);
    if (!isObject(answer)) return null;
    const facts = readFacts(answer.facts);
    const prefill = readPrefill(answer.prefill);
    return facts && prefill ? { facts, prefill } : null;
  } catch {
    return null;
  }
}

/** Asks LeetLog through the background worker; no answer at all is a network failure. */
export async function ask<M extends Message>(message: M): Promise<Answer<M>> {
  try {
    const answer = (await chrome.runtime.sendMessage(message)) as Answer<M> | undefined;
    return answer ?? ({ kind: "network" } as Answer<M>);
  } catch {
    return { kind: "network" } as Answer<M>;
  }
}

const session: StorageArea = {
  get: (key) => chrome.storage.session.get(key),
  set: (items) => chrome.storage.session.set(items),
  remove: (key) => chrome.storage.session.remove(key),
};

export const drafts = draftStore(session);

// The toolbar popup opens over this page: store every draft write still under way, then say so
// (the content script closes this panel and the popup reads the draft).
window.addEventListener("message", async (event) => {
  const parent = pageOrigin();
  if (!parent || event.origin !== parent || event.source !== window.parent) return;
  if (!readPageMessage(event.data)) return;
  await Promise.all([drafts.settled(), lastProblem.settled()]);
  tellPage({ type: "flushed" });
});

/** The problem whose form was open last (with a draft): the popup reopens on it. */
export const lastProblem = {
  key: "panel:last",
  /** The last write, landed or failed. */
  writing: Promise.resolve(),
  settled(): Promise<void> {
    return this.writing;
  },
  async load(): Promise<unknown> {
    try {
      return (await session.get(this.key))[this.key] ?? null;
    } catch {
      return null;
    }
  },
  save(value: unknown): Promise<void> {
    this.writing = session.set({ [this.key]: value }).catch(() => {});
    return this.writing;
  },
  async clear() {
    try {
      await session.remove(this.key);
    } catch {}
  },
};

export const LEETLOG_URL = __LEETLOG_URL__;
