import { describe, expect, it, vi } from "vitest";
import {
  CLEAR_UNSAVED_COOKIE,
  clearPendingRows,
  clearUnsavedScript,
  createPendingRows,
  restoreDecision,
} from "./pending-rows";
import { blankAttempt, blankProblem } from "./tracker-state";

function fakeStorage(limit = Number.POSITIVE_INFINITY): Storage {
  const map = new Map<string, string>();
  return {
    getItem: (key) => map.get(key) ?? null,
    setItem: (key, value) => {
      if (value.length > limit) throw new DOMException("full", "QuotaExceededError");
      map.set(key, value);
    },
    removeItem: (key) => void map.delete(key),
    clear: () => map.clear(),
    key: (index) => [...map.keys()][index] ?? null,
    get length() {
      return map.size;
    },
  };
}

const now = "2026-11-22T10:00:00.000Z";
const problem = blankProblem({ id: "p1", name: "Two Sum", now });
const attempt = {
  ...blankAttempt({ id: "a1", problemId: "p1", date: "2026-11-22", now }),
  time_taken_min: 25,
};
const row = { attempt, problem, newProblem: false };

describe("the copy in the tab", () => {
  it("keeps rows per user, stamped", () => {
    const storage = fakeStorage();
    const mine = createPendingRows(() => storage, "u1", { now: () => 1000 });
    mine.put(row);
    expect(mine.all()).toEqual([{ ...row, savedAt: 1000 }]);
    expect(createPendingRows(() => storage, "u2").all()).toEqual([]);
    mine.remove("a1");
    expect(storage.length).toBe(0);
  });

  it("drops entries of the wrong shape, whatever field is wrong", () => {
    const storage = fakeStorage();
    const good = { ...row, savedAt: 1 };
    const bad = [
      { ...good, attempt: { ...attempt, time_taken_min: "25" } },
      { ...good, attempt: { ...attempt, solved: "Maybe" } },
      { ...good, attempt: { ...attempt, reflection: 3 } },
      { ...good, attempt: { ...attempt, redo_on: {} } },
      { ...good, attempt: { ...attempt, problem_id: "p2" } },
      { ...good, problem: { ...problem, difficulty: "Brutal" } },
      { ...good, problem: { ...problem, leetcode_number: "1" } },
      { ...good, problem: { ...problem, topic_id: 7 } },
      { ...good, problem: { ...problem, name: "" } },
      { ...good, savedAt: "yesterday" },
      { ...good, newProblem: "yes" },
      null,
      "row",
    ];
    storage.setItem("leetlog-unsaved:u1", JSON.stringify([...bad, good]));
    expect(createPendingRows(() => storage, "u1").all()).toEqual([good]);
  });

  it("says so once when the tab cannot keep it", () => {
    const onWriteFailed = vi.fn();
    const pending = createPendingRows(() => fakeStorage(10), "u1", { onWriteFailed });
    pending.put(row);
    pending.put(row);
    expect(onWriteFailed).toHaveBeenCalledOnce();
  });
});

describe("what a copy is worth on the next visit", () => {
  const fresh = { problems: [problem], attempts: [] as (typeof attempt)[] };
  const day = 86_400_000;
  const copy = { ...row, savedAt: 10 * day };
  const at = 10 * day + 1000;

  it("is asked about when the database does not have the attempt", () => {
    expect(restoreDecision(copy, fresh, at)).toBe("ask");
    const newOne = { ...copy, newProblem: true };
    expect(restoreDecision(newOne, { problems: [], attempts: [] }, at)).toBe("ask");
  });

  it("is sent again when the database has the attempt as it was inserted", () => {
    const inserted = { ...attempt, time_taken_min: null, updated_at: attempt.created_at };
    expect(restoreDecision(copy, { ...fresh, attempts: [inserted] }, at)).toBe("replay");
  });

  it("is dropped when the attempt was changed elsewhere since", () => {
    const edited = { ...attempt, updated_at: "2026-11-23T10:00:00.000Z" };
    expect(restoreDecision(copy, { ...fresh, attempts: [edited] }, at)).toBe("drop");
  });

  it("is dropped when its Problem is gone", () => {
    expect(restoreDecision(copy, { problems: [], attempts: [] }, at)).toBe("drop");
  });

  it("is dropped after a week", () => {
    expect(restoreDecision(copy, fresh, 17 * day + 1)).toBe("drop");
  });
});

describe("signing out", () => {
  it("clears every user's copies, or all but the signed-in user's", () => {
    const storage = fakeStorage();
    storage.setItem("leetlog-unsaved:u1", "[]");
    storage.setItem("leetlog-unsaved:u2", "[]");
    storage.setItem("leetlog-theme", "dark");
    clearPendingRows(storage, "u2");
    expect(storage.getItem("leetlog-unsaved:u1")).toBeNull();
    expect(storage.getItem("leetlog-unsaved:u2")).toBe("[]");
    clearPendingRows(storage);
    expect(storage.length).toBe(1);
  });

  it("is noticed by the page after the sign-out redirect", () => {
    const storage = fakeStorage();
    storage.setItem("leetlog-unsaved:u1", "[]");
    storage.setItem("other", "x");
    const document = { cookie: `a=1; ${CLEAR_UNSAVED_COOKIE}=1` };
    new Function("document", "sessionStorage", clearUnsavedScript)(document, storage);
    expect(storage.getItem("leetlog-unsaved:u1")).toBeNull();
    expect(storage.getItem("other")).toBe("x");
    expect(document.cookie).toContain(`${CLEAR_UNSAVED_COOKIE}=; Max-Age=0`);

    storage.setItem("leetlog-unsaved:u1", "[]");
    new Function("document", "sessionStorage", clearUnsavedScript)({ cookie: "a=1" }, storage);
    expect(storage.getItem("leetlog-unsaved:u1")).toBe("[]");
  });
});
