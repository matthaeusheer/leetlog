/** The panel's ties to the browser: the background worker, session storage, the page around it. */
import { todayIso } from "@/lib/dates";
import type { ProblemFacts } from "@/lib/extension/problem-facts";
import { isObject } from "../is-object";
import type { Answer, Message, StateMessage, TabMessage, TabProblem } from "../protocol";
import { draftStore, type StorageArea } from "./drafts";
import { draftKey, readFacts, readPrefill } from "./log-form";

/** The pages the drawer opens in (manifest `content_scripts`). */
const PROBLEM_SITES = ["https://leetcode.com", "https://neetcode.io"];

/** The problem page around the drawer, or null (the popup). */
function pageOrigin(): string | null {
  const parent = window.location.ancestorOrigins?.[0];
  return parent && PROBLEM_SITES.includes(parent) ? parent : null;
}

/** Tells the content script around the drawer to close it (Esc, Close). */
export function closeDrawer() {
  const origin = pageOrigin();
  if (origin) window.parent.postMessage({ source: "leetlog-panel", type: "close" }, origin);
}

/** An Attempt for the problem was saved: Active time starts again, no reopening today. */
export async function markSaved(facts: ProblemFacts) {
  const message: StateMessage = { type: "saved", key: draftKey(facts), date: todayIso() };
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

/** The problem whose form was open last (with a draft): the popup reopens on it. */
export const lastProblem = {
  key: "panel:last",
  async load(): Promise<unknown> {
    try {
      return (await session.get(this.key))[this.key] ?? null;
    } catch {
      return null;
    }
  },
  async save(value: unknown) {
    try {
      await session.set({ [this.key]: value });
    } catch {}
  },
  async clear() {
    try {
      await session.remove(this.key);
    } catch {}
  },
};

export const LEETLOG_URL = __LEETLOG_URL__;
