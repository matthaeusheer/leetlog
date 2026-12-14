/**
 * The Submissions the Extension holds per problem (`draftKey`) until LeetLog has them (ADR 0021):
 * buffered until that problem's Save and sent with it; after a Save, a submit the same local day
 * is appended to the saved Attempt at once. Kept by the background worker in
 * `chrome.storage.session`: closing the browser drops what was not sent.
 */
import type { AttemptRequest } from "@/lib/extension/attempt-request";
import {
  type AppendedSubmissions,
  MAX_SUBMISSIONS_PER_ATTEMPT,
  type SubmissionInput,
  type SubmissionsRequest,
} from "@/lib/extension/submission-request";
import { isObject } from "./is-object";
import type { StorageArea } from "./panel/drafts";
import { draftKey } from "./problem-key";
import type { Result, Saved } from "./protocol";

type Held = {
  /** Not yet with LeetLog, oldest first. */
  buffer: SubmissionInput[];
  /** The Attempt last saved for the problem, and the local date it was saved on. */
  attempt: { id: string; savedOn: string } | null;
};

/** How the background reaches LeetLog. */
export type LeetlogCalls = {
  save(body: AttemptRequest): Promise<Result<Saved>>;
  append(body: SubmissionsRequest): Promise<Result<AppendedSubmissions>>;
};

const EMPTY: Held = { buffer: [], attempt: null };

function read(value: unknown): Held {
  if (!isObject(value) || !Array.isArray(value.buffer)) return EMPTY;
  const { attempt } = value;
  const valid =
    attempt === null ||
    (isObject(attempt) && typeof attempt.id === "string" && typeof attempt.savedOn === "string");
  return valid ? (value as Held) : EMPTY;
}

/** The latest ones the database takes, each id once. */
function added(buffer: SubmissionInput[], submission: SubmissionInput): SubmissionInput[] {
  if (buffer.some((held) => held.id === submission.id)) return buffer;
  return [...buffer, submission].slice(-MAX_SUBMISSIONS_PER_ATTEMPT);
}

/** LeetLog's words (`POST /api/extension/submissions`) when the Attempt is not the user's (any more). */
const GONE = "attempt_id is not one of your Attempts";
/** …and when it holds `MAX_SUBMISSIONS_PER_ATTEMPT` already. */
const FULL = `An attempt holds at most ${MAX_SUBMISSIONS_PER_ATTEMPT} submissions.`;

export function submissionBuffers(area: StorageArea, leetlog: LeetlogCalls, today: () => string) {
  const storageKey = (key: string) => `submissions:${key}`;
  const load = async (key: string) => {
    try {
      return read((await area.get(storageKey(key)))[storageKey(key)]);
    } catch {
      return EMPTY;
    }
  };
  const store = async (key: string, held: Held) => {
    try {
      await area.set({ [storageKey(key)]: held });
    } catch {}
  };

  // One at a time, a Save included: a submit during a Save waits and then knows its Attempt.
  let queue: Promise<unknown> = Promise.resolve();
  const inTurn = <T>(task: () => Promise<T>): Promise<T> => {
    const done = queue.then(task);
    queue = done.catch(() => {});
    return done;
  };

  async function record(key: string, submission: SubmissionInput) {
    const held = await load(key);
    const buffer = added(held.buffer, submission);
    const attempt = held.attempt?.savedOn === today() ? held.attempt : null;
    if (!attempt) return store(key, { ...held, buffer });
    const answer = await leetlog.append({ attempt_id: attempt.id, submissions: buffer });
    if (answer.kind === "ok") return store(key, { ...held, buffer: [] });
    if (answer.kind === "invalid" && answer.error === GONE)
      return store(key, { buffer, attempt: null });
    // The Attempt holds 50 already: these never fit.
    if (answer.kind === "invalid" && answer.error === FULL)
      return store(key, { ...held, buffer: [] });
    // Offline, signed out, LeetLog down: retried with the next submit.
    return store(key, { ...held, buffer });
  }

  async function save(body: AttemptRequest): Promise<Result<Saved>> {
    const key = draftKey(body.problem.facts);
    const { buffer } = await load(key);
    let answer = await leetlog.save(buffer.length ? { ...body, submissions: buffer } : body);
    // Refused, maybe for a Submission: the Attempt goes without them (ui-rules: never lose typed
    // work) and they are dropped. Refused again: the form is at fault, they wait for its retry.
    if (answer.kind === "invalid" && buffer.length) answer = await leetlog.save(body);
    if (answer.kind === "ok")
      await store(key, { buffer: [], attempt: { id: answer.value.attemptId, savedOn: today() } });
    return answer;
  }

  return {
    /** A judged submit on the problem: buffered, or appended to the day's saved Attempt. */
    record: (key: string, submission: SubmissionInput) => inTurn(() => record(key, submission)),
    /** Saves an Attempt with the problem's buffered Submissions; LeetLog's answer as is. */
    save: (body: AttemptRequest) => inTurn(() => save(body)),
  };
}
