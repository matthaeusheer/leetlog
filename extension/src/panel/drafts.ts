import type { Draft } from "./log-form";

/** The part of `chrome.storage.session` the drafts use. */
export type StorageArea = {
  get(key: string): Promise<Record<string, unknown>>;
  set(items: Record<string, unknown>): Promise<void>;
  remove(key: string): Promise<void>;
};

const isObject = (value: unknown): value is Record<string, unknown> =>
  typeof value === "object" && value !== null;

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
  return {
    async load(key: string): Promise<Draft | null> {
      try {
        const value = (await area.get(storageKey(key)))[storageKey(key)];
        return isDraft(value) ? value : null;
      } catch {
        return null;
      }
    },
    async save(key: string, draft: Draft): Promise<void> {
      try {
        await area.set({ [storageKey(key)]: draft });
      } catch {}
    },
    async clear(key: string): Promise<void> {
      try {
        await area.remove(storageKey(key));
      } catch {}
    },
  };
}

export type DraftStore = ReturnType<typeof draftStore>;
