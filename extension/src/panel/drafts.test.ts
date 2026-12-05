import { describe, expect, it } from "vitest";
import { draftStore, type StorageArea } from "./drafts";
import type { Draft } from "./log-form";

/** chrome.storage.session, in memory. */
function fakeArea(): StorageArea & { items: Record<string, unknown> } {
  const items: Record<string, unknown> = {};
  return {
    items,
    async get(key) {
      return key in items ? { [key]: structuredClone(items[key]) } : {};
    },
    async set(values) {
      Object.assign(items, structuredClone(values));
    },
    async remove(key) {
      delete items[key];
    },
  };
}

const draft: Draft = {
  form: {
    date: "2026-12-05",
    minutes: "18",
    solved: "Yes",
    redo: null,
    reflection: "Sort, then two pointers.",
  },
  topicId: "t-two-pointers",
  difficulty: "Medium",
  problemId: "11111111-1111-4111-8111-111111111111",
  attemptId: "22222222-2222-4222-8222-222222222222",
};

describe("the draft store", () => {
  it("gives back what was typed for a problem, until Save clears it", async () => {
    const drafts = draftStore(fakeArea());
    expect(await drafts.load("number:15")).toBeNull();
    await drafts.save("number:15", draft);
    expect(await drafts.load("number:15")).toEqual(draft);
    expect(await drafts.load("number:1")).toBeNull();
    await drafts.clear("number:15");
    expect(await drafts.load("number:15")).toBeNull();
  });

  it("keeps each problem's draft apart", async () => {
    const drafts = draftStore(fakeArea());
    await drafts.save("number:15", draft);
    await drafts.save("name:python decorators", { ...draft, difficulty: null });
    expect((await drafts.load("number:15"))?.difficulty).toBe("Medium");
    expect((await drafts.load("name:python decorators"))?.difficulty).toBeNull();
  });

  it("ignores something stored there that is not a draft", async () => {
    const area = fakeArea();
    const drafts = draftStore(area);
    await drafts.save("number:15", draft);
    const [key] = Object.keys(area.items);
    area.items[key ?? ""] = { form: "garbage" };
    expect(await drafts.load("number:15")).toBeNull();
  });

  it("reads a storage failure as no draft", async () => {
    const broken: StorageArea = {
      get: () => Promise.reject(new Error("gone")),
      set: () => Promise.reject(new Error("gone")),
      remove: () => Promise.reject(new Error("gone")),
    };
    const drafts = draftStore(broken);
    expect(await drafts.load("number:15")).toBeNull();
    await expect(drafts.save("number:15", draft)).resolves.toBeUndefined();
  });
});
