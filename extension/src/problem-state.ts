/**
 * What the Extension remembers about a problem for the browser session, by `draftKey`: its Active
 * time, whether its solutions were opened, and the day an Attempt for it was last saved. Kept by
 * the background worker in `chrome.storage.session` (content scripts cannot reach it).
 */
import type { SolveStatus } from "@/lib/enums";
import { isObject } from "./is-object";
import type { StorageArea } from "./panel/drafts";

export type ProblemState = {
  /** Active time, in seconds since the last Save. */
  seconds: number;
  /** The solutions or editorial were opened since the last Save. */
  sawSolutions: boolean;
  /** The local date an Attempt for the problem was last saved. */
  savedOn: string | null;
};

/** What the Log panel starts with on a problem page. */
export type Prefill = { date: string; minutes: string; solved: SolveStatus | null };

const FRESH: ProblemState = { seconds: 0, sawSolutions: false, savedOn: null };

function read(value: unknown): ProblemState {
  if (!isObject(value)) return FRESH;
  const { seconds, sawSolutions, savedOn } = value;
  return typeof seconds === "number" &&
    Number.isFinite(seconds) &&
    typeof sawSolutions === "boolean" &&
    (savedOn === null || typeof savedOn === "string")
    ? { seconds, sawSolutions, savedOn }
    : FRESH;
}

export function problemStates(area: StorageArea) {
  const storageKey = (key: string) => `problem:${key}`;
  const load = async (key: string) => {
    try {
      return read((await area.get(storageKey(key)))[storageKey(key)]);
    } catch {
      return FRESH;
    }
  };
  // One change at a time, so tabs adding seconds at once all count.
  let queue: Promise<unknown> = Promise.resolve();
  const change = (key: string, next: (state: ProblemState) => ProblemState) => {
    const done = queue.then(async () => {
      try {
        await area.set({ [storageKey(key)]: next(await load(key)) });
      } catch {}
    });
    queue = done;
    return done;
  };
  return {
    /** After the changes asked for before it. */
    load: (key: string) => queue.then(() => load(key)),
    addSeconds: (key: string, seconds: number) =>
      change(key, (state) => ({ ...state, seconds: state.seconds + Math.max(0, seconds) })),
    sawSolutions: (key: string) => change(key, (state) => ({ ...state, sawSolutions: true })),
    /** An Attempt was saved: Active time and the solutions start again. */
    saved: (key: string, date: string) => change(key, () => ({ ...FRESH, savedOn: date })),
  };
}

export type ProblemStates = ReturnType<typeof problemStates>;

/** After a Save the same day, an Accepted submission does not open the panel again. */
export const opensOnAccept = (state: ProblemState, today: string) => state.savedOn !== today;

export function prefillOf(
  state: ProblemState,
  { accepted, today }: { accepted: boolean; today: string },
): Prefill {
  return {
    date: today,
    minutes: state.seconds > 0 ? String(Math.ceil(state.seconds / 60)) : "",
    solved: state.sawSolutions ? "With solutions" : accepted ? "Yes" : null,
  };
}
