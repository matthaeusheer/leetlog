/** The panel's ties to the browser: the background worker and session storage. */
import type { Answer, Message } from "../protocol";
import { draftStore, type StorageArea } from "./drafts";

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
