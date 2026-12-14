import { isObject } from "../is-object";
import type { Draft } from "./log-form";

/** The part of `chrome.storage.session` the drafts use. */
export type StorageArea = {
  get(key: string): Promise<Record<string, unknown>>;
  set(items: Record<string, unknown>): Promise<void>;
  remove(key: string): Promise<void>;
};

function isDraft(value: unknown): value is Draft {
  if (!isObject(value) || !isObject(value.form)) return false;
  const { form } = value;
  return (
    typeof form.date === "string" &&
    typeof form.minutes === "string" &&
    typeof form.reflection === "string" &&
    typeof value.problemId === "string" &&
    typeof value.attemptId === "string"
  );
}

/**
 * The Log panel's typed forms, one per problem (`draftKey`), kept in the browser session until
 * Save. Storage failures lose the draft, never the panel.
 */
export function draftStore(area: StorageArea) {
  const storageKey = (key: string) => `draft:${key}`;
  /** Writes not yet landed. */
  const pending = new Set<Promise<void>>();
  const track = (write: Promise<void>) => {
    const done = write.catch(() => {});
    pending.add(done);
    done.then(() => pending.delete(done));
    return done;
  };
  return {
    async load(key: string): Promise<Draft | null> {
      try {
        const value = (await area.get(storageKey(key)))[storageKey(key)];
        return isDraft(value) ? value : null;
      } catch {
        return null;
      }
    },
    save(key: string, draft: Draft): Promise<void> {
      return track(Promise.resolve().then(() => area.set({ [storageKey(key)]: draft })));
    },
    clear(key: string): Promise<void> {
      return track(Promise.resolve().then(() => area.remove(storageKey(key))));
    },
    /** Resolves once every save and clear started so far has landed (or failed). */
    async settled(): Promise<void> {
      await Promise.all(pending);
    },
  };
}

export type DraftStore = ReturnType<typeof draftStore>;
