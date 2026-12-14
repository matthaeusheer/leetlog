import { beforeEach, describe, expect, it, vi } from "vitest";
import { LIMIT_ERROR } from "@/lib/billing/limit";
import type { ActionResult, Attempt, Problem } from "@/lib/types";
import { createPendingRows } from "./pending-rows";
import { blankAttempt, blankProblem, type TrackerState } from "./tracker-state";
import { createTrackerStore, type TrackerApi } from "./tracker-store";

const now = "2026-11-22T10:00:00.000Z";
const p1 = blankProblem({ id: "p1", name: "Two Sum", now });
const p2 = blankProblem({ id: "p2", name: "Word Ladder", now });
const a1 = blankAttempt({ id: "a1", problemId: "p1", date: "2026-11-20", now });

const OK: ActionResult = { ok: true, data: null };
const REFUSED: ActionResult = { ok: false, error: "Refused." };

/** A server whose answers the test gives, one per call, in any order. */
function fakeServer() {
  type Call = {
    name: string;
    args: unknown[];
    resolve: (r: ActionResult) => void;
    lose: () => void;
  };
  const calls: Call[] = [];
  const action =
    (name: string) =>
    (...args: unknown[]) =>
      new Promise<ActionResult<never>>((resolve, reject) => {
        calls.push({
          name,
          args,
          resolve: (result) => resolve(result as ActionResult<never>),
          lose: () => reject(new Error("network")),
        });
      });
  const api = Object.fromEntries(
    [
      "createAttempt",
      "createProblemWithAttempt",
      "updateAttempt",
      "updateProblem",
      "deleteAttempt",
      "deleteProblem",
    ].map((name) => [name, action(name)]),
  ) as unknown as TrackerApi;
  return { api, calls, names: () => calls.map((call) => call.name) };
}

function fakeStorage(): Storage {
  const map = new Map<string, string>();
  return {
    getItem: (key) => map.get(key) ?? null,
    setItem: (key, value) => void map.set(key, value),
    removeItem: (key) => void map.delete(key),
    clear: () => map.clear(),
    key: (index) => [...map.keys()][index] ?? null,
    get length() {
      return map.size;
    },
  };
}

let clock = Date.parse(now);
const settle = () => new Promise((resolve) => setTimeout(resolve, 0));

let server: ReturnType<typeof fakeServer>;
let storage: Storage;
let notify: ReturnType<typeof vi.fn<(message: string) => void>>;
let onLimitReached: ReturnType<typeof vi.fn<() => void>>;
let onSaved: ReturnType<typeof vi.fn<() => void>>;

function newStore(
  initial: { problems: Problem[]; attempts: Attempt[] } = { problems: [p1, p2], attempts: [a1] },
  options: { readOnly?: boolean; userId?: string } = {},
) {
  return createTrackerStore({
    initial,
    api: server.api,
    pending: createPendingRows(() => storage, options.userId ?? "u1", { now: () => clock }),
    now: () => clock,
    readOnly: options.readOnly ?? false,
    notify: (message) => notify(message),
    onLimitReached: () => onLimitReached(),
    onSaved: () => onSaved(),
  });
}

beforeEach(() => {
  clock = Date.parse(now);
  server = fakeServer();
  storage = fakeStorage();
  notify = vi.fn();
  onLimitReached = vi.fn();
  onSaved = vi.fn();
});

type Store = ReturnType<typeof newStore>;
const started = (id: string | null): string => {
  if (!id) throw new Error("not started");
  return id;
};
const status = (store: Store, id: string) =>
  store.getState().unsaved.find((row) => row.attempt.id === id)?.status ?? "saved";
const minutes = (state: TrackerState, id: string) =>
  state.attempts.find((attempt) => attempt.id === id)?.time_taken_min;
const listed = (store: Store, id: string) =>
  store.getState().attempts.some((attempt) => attempt.id === id);

describe("a row nobody typed into", () => {
  it("is forgotten when left, and nothing was sent", () => {
    const store = newStore();
    const id = started(store.logAttempt("p1"));
    store.leaveDraft(id);
    expect(listed(store, id)).toBe(false);
    expect(server.calls).toHaveLength(0);
    expect(store.getState()).toMatchObject({ draft: null, unsaved: [] });
  });

  it("is forgotten with its new Problem", () => {
    const store = newStore();
    store.leaveDraft(started(store.logNewProblem("Mine")));
    expect(store.getState().problems.map((problem) => problem.id)).toEqual(["p1", "p2"]);
  });

  it("is the same row when asked for again", () => {
    const store = newStore();
    expect(store.logAttempt("p1")).toBe(store.logAttempt("p1"));
  });

  it("is saved by Done with its date alone", async () => {
    const store = newStore();
    const id = started(store.logAttempt("p1"));
    store.finishDraft(store.getState().draft?.attempt.id ?? "");
    expect(server.names()).toEqual(["createAttempt"]);
    server.calls[0].resolve(OK);
    await settle();
    expect(status(store, id)).toBe("saved");
    expect(store.getState().draft).toBeNull();
  });
});

describe("a value entered", () => {
  it("saves the row in one write; leaving keeps it", async () => {
    const store = newStore();
    const id = started(store.logAttempt("p1"));
    store.patchAttempt(id, { time_taken_min: 25 });
    expect(server.calls[0].args[0]).toMatchObject({ id, time_taken_min: 25 });
    server.calls[0].resolve(OK);
    await settle();
    store.leaveDraft(id);
    expect(listed(store, id)).toBe(true);
    expect(onSaved).toHaveBeenCalled();
  });

  it("and Done at once save it once", async () => {
    const store = newStore();
    const id = started(store.logAttempt("p1"));
    store.patchAttempt(id, { time_taken_min: 25 });
    store.finishDraft(store.getState().draft?.attempt.id ?? "");
    expect(server.names()).toEqual(["createAttempt"]);
  });

  it("made while the insert is under way waits for it", async () => {
    const store = newStore();
    const id = started(store.logAttempt("p1"));
    store.patchAttempt(id, { time_taken_min: 25 });
    store.patchAttempt(id, { solved: "Yes" });
    await settle();
    expect(server.names()).toEqual(["createAttempt"]);
    server.calls[0].resolve(OK);
    await settle();
    expect(server.calls[1]).toMatchObject({ name: "updateAttempt", args: [id, { solved: "Yes" }] });
  });
});

describe("a save that fails", () => {
  it("A: keeps the values when the row was already left, through any next click", async () => {
    const store = newStore();
    const id = started(store.logAttempt("p1"));
    store.patchAttempt(id, { time_taken_min: 25 });
    store.leaveDraft(id);
    server.calls[0].resolve(REFUSED);
    await settle();
    expect(status(store, id)).toBe("failed");
    store.leaveDraft(id);
    store.leaveDraft(id);
    expect(minutes(store.getState(), id)).toBe(25);
    expect(notify).toHaveBeenCalledWith("Not saved: Refused.");
  });

  it("B: keeps the row when another one is started", async () => {
    const store = newStore();
    const id = started(store.logAttempt("p1"));
    store.patchAttempt(id, { time_taken_min: 25 });
    server.calls[0].lose();
    await settle();
    const other = started(store.logAttempt("p2"));
    expect(minutes(store.getState(), id)).toBe(25);
    expect(store.getState().draft?.attempt.id).toBe(other);
    expect(status(store, id)).toBe("unknown");
  });

  it("C: keeps the row when another one was started before the answer came", async () => {
    const store = newStore();
    const id = started(store.logAttempt("p1"));
    store.patchAttempt(id, { time_taken_min: 25 });
    const other = started(store.logAttempt("p2"));
    server.calls[0].lose();
    await settle();
    expect(minutes(store.getState(), id)).toBe(25);
    expect(store.getState().draft?.attempt.id).toBe(other);
    store.leaveDraft(other);
    expect(listed(store, other)).toBe(false);
    expect(listed(store, id)).toBe(true);
  });

  it("D: keeps a new Problem and its values over the Free limit", async () => {
    const store = newStore();
    const id = started(store.logNewProblem("Mine"));
    store.patchAttempt(id, { time_taken_min: 25 });
    server.calls[0].resolve({ ok: false, error: LIMIT_ERROR });
    await settle();
    expect(onLimitReached).toHaveBeenCalledOnce();
    expect(notify).not.toHaveBeenCalled();
    store.leaveDraft(id);
    expect(minutes(store.getState(), id)).toBe(25);
    expect(store.getState().problems.map((problem) => problem.name)).toContain("Mine");
  });

  it("is retried with the latest values by retry, by Done and by an edit", async () => {
    const store = newStore();
    const id = started(store.logAttempt("p1"));
    store.patchAttempt(id, { time_taken_min: 25 });
    server.calls[0].lose();
    await settle();
    store.patchAttempt(id, { solved: "Yes" });
    expect(server.calls[1].args[0]).toMatchObject({ id, time_taken_min: 25, solved: "Yes" });
    server.calls[1].lose();
    await settle();
    store.finishDraft(store.getState().draft?.attempt.id ?? "");
    expect(server.names()).toEqual(["createAttempt", "createAttempt", "createAttempt"]);
    server.calls[2].lose();
    await settle();
    store.retry();
    server.calls[3].resolve(OK);
    await settle();
    expect(status(store, id)).toBe("saved");
    expect(minutes(store.getState(), id)).toBe(25);
  });

  it("keeps an edit made while the insert was under way", async () => {
    const store = newStore();
    const id = started(store.logAttempt("p1"));
    store.patchAttempt(id, { time_taken_min: 25 });
    store.patchAttempt(id, { time_taken_min: 30 });
    server.calls[0].lose();
    await settle();
    expect(minutes(store.getState(), id)).toBe(30);
    expect(server.calls).toHaveLength(1);
    store.retry();
    expect(server.calls[1].args[0]).toMatchObject({ time_taken_min: 30 });
  });

  it("shows the last value the server took, whatever order edits were refused in", async () => {
    const store = newStore();
    store.patchAttempt("a1", { time_taken_min: 1 });
    store.patchAttempt("a1", { time_taken_min: 2 });
    server.calls[0].resolve(REFUSED);
    await settle();
    expect(minutes(store.getState(), "a1")).toBe(2);
    server.calls[1].resolve(OK);
    await settle();
    expect(minutes(store.getState(), "a1")).toBe(2);

    store.patchAttempt("a1", { time_taken_min: 3 });
    store.patchAttempt("a1", { time_taken_min: 4 });
    server.calls[2].resolve(OK);
    server.calls[3].resolve(REFUSED);
    await settle();
    expect(minutes(store.getState(), "a1")).toBe(3);
  });

  it("A->B refused, then B->C taken: shows C", async () => {
    const store = newStore();
    store.patchAttempt("a1", { time_taken_min: 5 });
    server.calls[0].resolve(REFUSED);
    store.patchAttempt("a1", { time_taken_min: 6 });
    await settle();
    server.calls[1].resolve(OK);
    await settle();
    expect(minutes(store.getState(), "a1")).toBe(6);
  });

  it("marks a row the server may have kept half of as unknown", async () => {
    const store = newStore();
    const id = started(store.logNewProblem("Mine"));
    store.patchAttempt(id, { time_taken_min: 25 });
    server.calls[0].resolve({ ok: false, error: "Refused.", uncertain: true });
    await settle();
    expect(status(store, id)).toBe("unknown");
  });

  it("undoes only the refused edit of a saved row", async () => {
    const store = newStore();
    store.patchAttempt("a1", { time_taken_min: 9 });
    const id = started(store.logAttempt("p2"));
    server.calls[0].resolve(REFUSED);
    await settle();
    expect(minutes(store.getState(), "a1")).toBeNull();
    expect(store.getState().draft?.attempt.id).toBe(id);
  });

  it("says whether an edit of a saved row was taken (the Attempt view keeps refused text)", async () => {
    const store = newStore();
    const refused = store.patchAttempt("a1", { reflection: "Two pointers" });
    const taken = store.patchAttempt("a1", { time_taken_min: 12 });
    server.calls[0].resolve(REFUSED);
    server.calls[1].resolve(OK);
    expect(await refused).toBe("refused");
    expect(await taken).toBe("ok");
    expect(
      await newStore({ problems: [p1], attempts: [a1] }, { readOnly: true }).patchAttempt("a1", {
        time_taken_min: 3,
      }),
    ).toBe("refused");
  });
});

describe("deleting an unsaved row", () => {
  const failedRow = async (how: "refuse" | "lose") => {
    const store = newStore();
    const id = started(store.logNewProblem("Mine"));
    store.patchAttempt(id, { time_taken_min: 25 });
    if (how === "refuse") server.calls[0].resolve(REFUSED);
    else server.calls[0].lose();
    await settle();
    return { store, id };
  };

  it("forgets a refused one without asking the server", async () => {
    const { store, id } = await failedRow("refuse");
    store.removeAttempt(id);
    expect(listed(store, id)).toBe(false);
    expect(store.getState().problems).toHaveLength(2);
    expect(server.calls).toHaveLength(1);
    expect(storage.length).toBe(0);
  });

  it("also removes what the server may have when no answer came, or keeps the row", async () => {
    const { store, id } = await failedRow("lose");
    store.removeAttempt(id);
    expect(listed(store, id)).toBe(false);
    await settle();
    expect(server.calls[1].name).toBe("deleteProblem");
    server.calls[1].lose();
    await settle();
    expect(minutes(store.getState(), id)).toBe(25);
    expect(status(store, id)).toBe("unknown");
    store.removeAttempt(id);
    await settle();
    server.calls[2].resolve(OK);
    await settle();
    expect(store.getState().unsaved).toEqual([]);
    expect(store.getState().problems).toHaveLength(2);
  });

  it("while its insert is under way leaves no phantom Problem when that fails", async () => {
    const store = newStore();
    const id = started(store.logNewProblem("Mine"));
    store.patchAttempt(id, { time_taken_min: 25 });
    store.removeAttempt(id);
    server.calls[0].resolve(REFUSED);
    await settle();
    expect(store.getState().problems.map((problem) => problem.id)).toEqual(["p1", "p2"]);
    expect(store.getState()).toMatchObject({ unsaved: [], draft: null });
    expect(listed(store, id)).toBe(false);
    expect(server.calls).toHaveLength(1);
    expect(storage.length).toBe(0);
  });

  it("while its insert is under way deletes it when that succeeds", async () => {
    const store = newStore();
    const id = started(store.logAttempt("p1"));
    store.patchAttempt(id, { time_taken_min: 25 });
    store.removeAttempt(id);
    server.calls[0].resolve(OK);
    await settle();
    expect(server.names()).toEqual(["createAttempt", "deleteAttempt"]);
    expect(listed(store, id)).toBe(false);
  });

  it("goes with its Problem when the Problem is deleted", async () => {
    const store = newStore();
    const id = started(store.logAttempt("p1"));
    store.patchAttempt(id, { time_taken_min: 25 });
    store.removeProblem("p1");
    server.calls[0].lose();
    await settle();
    expect(server.calls[1].name).toBe("deleteProblem");
    expect(store.getState().unsaved).toEqual([]);
    server.calls[1].resolve(REFUSED);
    await settle();
    // Not deleted after all: the row and its values are back.
    expect(minutes(store.getState(), id)).toBe(25);
    expect(store.getState().problems.map((problem) => problem.id)).toContain("p1");
  });
});

describe("a second attempt of a Problem that is still being saved", () => {
  const twoRows = () => {
    const store = newStore();
    const first = started(store.logNewProblem("Mine"));
    store.patchAttempt(first, { time_taken_min: 25 });
    const problemId = store.getState().draft?.problem.id ?? "";
    const second = started(store.logAttempt(problemId));
    store.patchAttempt(second, { time_taken_min: 7 });
    return { store, first, second, problemId };
  };

  it("waits for the Problem", async () => {
    const { store, second } = twoRows();
    await settle();
    expect(server.names()).toEqual(["createProblemWithAttempt"]);
    server.calls[0].resolve(OK);
    await settle();
    expect(server.calls[1]).toMatchObject({ name: "createAttempt", args: [{ id: second }] });
    server.calls[1].resolve(OK);
    await settle();
    expect(store.getState().unsaved).toEqual([]);
  });

  it("is kept when the Problem is refused, and retried after it", async () => {
    const { store, first, second } = twoRows();
    server.calls[0].lose();
    await settle();
    expect(server.calls).toHaveLength(1);
    expect(minutes(store.getState(), first)).toBe(25);
    expect(minutes(store.getState(), second)).toBe(7);
    expect(notify).toHaveBeenCalledOnce();
    store.retry();
    await settle();
    expect(server.names().slice(1)).toEqual(["createProblemWithAttempt"]);
    server.calls[1].resolve(OK);
    await settle();
    expect(server.calls[2]).toMatchObject({ name: "createAttempt", args: [{ id: second }] });
  });

  it("brings the Problem along itself when the first one is deleted", async () => {
    const { store, first, second, problemId } = twoRows();
    server.calls[0].resolve(REFUSED);
    await settle();
    store.removeAttempt(first);
    expect(store.getState().problems.some((problem) => problem.id === problemId)).toBe(true);
    store.retry();
    await settle();
    expect(server.calls[1]).toMatchObject({
      name: "createProblemWithAttempt",
      args: [{ id: problemId }, { id: second }],
    });
  });
});

describe("leaving the Tracker before the answer", () => {
  const leftUnsaved = async (answer: "lose" | "limit" = "lose") => {
    const store = newStore();
    const id = started(store.logNewProblem("Mine"));
    store.patchAttempt(id, { time_taken_min: 25 });
    store.patchAttempt(id, { solved: "Yes" });
    if (answer === "lose") server.calls[0].lose();
    else server.calls[0].resolve({ ok: false, error: LIMIT_ERROR });
    await settle();
    const row = store.getState().unsaved[0];
    return { id, problem: row.problem, attempt: { ...row.attempt, time_taken_min: 25 } };
  };

  it("keeps the values in the tab and asks again on the next visit", async () => {
    const { id } = await leftUnsaved();
    const next = newStore();
    next.restore();
    next.restore();
    await settle();
    expect(minutes(next.getState(), id)).toBe(25);
    expect(status(next, id)).toBe("unknown");
    // The database does not have it: sending it again is the user's call.
    expect(server.calls).toHaveLength(1);
    next.retry();
    expect(server.calls[1].args[1]).toMatchObject({ id, solved: "Yes" });
    server.calls[1].resolve(OK);
    await settle();
    expect(status(next, id)).toBe("saved");
    expect(storage.length).toBe(0);
  });

  it("is discarded on request, also where the database may have it", async () => {
    const { id } = await leftUnsaved();
    const next = newStore();
    next.restore();
    next.removeAttempt(id);
    await settle();
    expect(server.calls[1].name).toBe("deleteProblem");
    server.calls[1].resolve(OK);
    await settle();
    expect(listed(next, id)).toBe(false);
    expect(storage.length).toBe(0);
  });

  it("is sent again quietly when the database has the row as it was inserted", async () => {
    const { id, problem, attempt } = await leftUnsaved("limit");
    const inserted = { ...attempt, time_taken_min: null, solved: null };
    const next = newStore({ problems: [p1, p2, problem], attempts: [a1, inserted] });
    next.restore();
    await settle();
    expect(server.calls[1].args[1]).toMatchObject({ id, time_taken_min: 25 });
    server.calls[1].resolve({ ok: false, error: LIMIT_ERROR });
    await settle();
    expect(onLimitReached).toHaveBeenCalledOnce();
    expect(minutes(next.getState(), id)).toBe(25);
  });

  it("gives way to newer values from elsewhere", async () => {
    const { id, problem, attempt } = await leftUnsaved();
    const edited = { ...attempt, time_taken_min: 40, updated_at: "2026-11-23T08:00:00.000Z" };
    const next = newStore({ problems: [p1, p2, problem], attempts: [a1, edited] });
    next.restore();
    await settle();
    expect(minutes(next.getState(), id)).toBe(40);
    expect(next.getState().unsaved).toEqual([]);
    expect(server.calls).toHaveLength(1);
    expect(storage.length).toBe(0);
  });

  it("is dropped when its Problem was deleted elsewhere, or after a week", async () => {
    const store = newStore();
    const id = started(store.logAttempt("p2"));
    store.patchAttempt(id, { time_taken_min: 25 });
    server.calls[0].lose();
    await settle();
    const without = newStore({ problems: [p1], attempts: [a1] });
    without.restore();
    expect(without.getState().unsaved).toEqual([]);
    expect(storage.length).toBe(0);

    await leftUnsaved();
    clock += 8 * 86_400_000;
    const late = newStore();
    late.restore();
    expect(late.getState().unsaved).toEqual([]);
    expect(storage.length).toBe(0);
  });

  it("drops the copy once the late answer says it was saved", async () => {
    const store = newStore();
    const id = started(store.logAttempt("p1"));
    store.patchAttempt(id, { time_taken_min: 25 });
    expect(storage.length).toBe(1);
    server.calls[0].resolve(OK);
    await settle();
    expect(storage.length).toBe(0);
    expect(status(store, id)).toBe("saved");
  });

  it("shows nobody else's values", async () => {
    const store = newStore();
    store.patchAttempt(started(store.logAttempt("p1")), { time_taken_min: 25 });
    const other = newStore(undefined, { userId: "u2" });
    other.restore();
    expect(other.getState().unsaved).toEqual([]);
  });

  it("works without storage, and with rubbish in it", () => {
    storage.setItem("leetlog-unsaved:u1", "{rubbish");
    const store = newStore();
    store.restore();
    expect(store.getState().unsaved).toEqual([]);
    const broken = createPendingRows(() => {
      throw new Error("denied");
    }, "u1");
    broken.put({ attempt: a1, problem: p1, newProblem: false });
    broken.remove("a1");
    expect(broken.all()).toEqual([]);
  });

  it("keeps an untouched row out of it", () => {
    const store = newStore();
    store.logAttempt("p1");
    expect(storage.length).toBe(0);
  });
});

describe("leaving", () => {
  it("is ignored for a row that is not the one being logged any more", () => {
    const store = newStore();
    const first = started(store.logAttempt("p1"));
    const second = started(store.logAttempt("p2"));
    store.leaveDraft(first);
    store.finishDraft(first);
    expect(store.getState().draft?.attempt.id).toBe(second);
    expect(server.calls).toHaveLength(0);
  });
});

describe("the demo", () => {
  it("changes nothing and says so", () => {
    const store = newStore(undefined, { readOnly: true });
    const before = store.getState();
    expect(store.logAttempt("p1")).toBeNull();
    expect(store.logNewProblem("Mine")).toBeNull();
    store.patchAttempt("a1", { time_taken_min: 1 });
    store.removeAttempt("a1");
    store.removeProblem("p1");
    store.restore();
    store.retry();
    expect(store.getState()).toBe(before);
    expect(server.calls).toHaveLength(0);
    expect(notify).toHaveBeenCalled();
  });
});
