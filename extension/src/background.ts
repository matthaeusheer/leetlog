/**
 * The Extension's service worker: the only part that talks to LeetLog. Its requests carry the
 * browser's LeetLog session cookie (ADR 0018); a panel inside another site's page could not send
 * it (third-party), so the panel asks here (`protocol.ts`). It also keeps each problem's session
 * state (`problem-state.ts`) for the content scripts, which cannot reach session storage, and the
 * Submissions not yet with LeetLog (`submission-buffer.ts`), and reads the LeetCode history for
 * LeetLog's Import page (`import/`).
 */
import { todayIso } from "@/lib/dates";
import { readSubmissions, type SubmissionInput } from "@/lib/extension/submission-request";
import { appendSubmissions, askLeetlog } from "./api";
import { installImport } from "./import/background-import";
import { isObject } from "./is-object";
import type { StorageArea } from "./panel/drafts";
import { problemStates } from "./problem-state";
import type { Message, StateMessage } from "./protocol";
import { submissionBuffers } from "./submission-buffer";

const isMessage = (value: unknown): value is Message =>
  isObject(value) && (value.type === "context" || value.type === "save");

function isStateMessage(value: unknown): value is StateMessage {
  if (!isObject(value) || typeof value.key !== "string" || !value.key) return false;
  switch (value.type) {
    case "problem-state":
    case "saw-solutions":
      return true;
    case "active-time":
      return typeof value.seconds === "number" && Number.isFinite(value.seconds);
    case "saved":
      return typeof value.date === "string";
    case "submission":
      return isObject(value.submission);
    default:
      return false;
  }
}

/** A Submission as LeetLog reads it (code over its limit dropped, outputs cut); null if invalid. */
function readSubmission(value: unknown): SubmissionInput | null {
  try {
    return readSubmissions([value], "submission", { min: 1 })[0] ?? null;
  } catch {
    return null;
  }
}

const session: StorageArea = {
  get: (key) => chrome.storage.session.get(key),
  set: (items) => chrome.storage.session.set(items),
  remove: (key) => chrome.storage.session.remove(key),
};

const leetlog = {
  origin: __LEETLOG_URL__,
  fetch: (url: string, init?: RequestInit) => fetch(url, init),
};

const states = problemStates(session);
const submissions = submissionBuffers(
  session,
  {
    save: (body) => askLeetlog({ type: "save", body }, leetlog),
    append: (body) => appendSubmissions(body, leetlog),
  },
  () => todayIso(),
);

function remember(message: StateMessage): Promise<unknown> {
  switch (message.type) {
    case "problem-state":
      return states.load(message.key);
    case "active-time":
      return states.addSeconds(message.key, message.seconds).then(() => null);
    case "saw-solutions":
      return states.sawSolutions(message.key).then(() => null);
    case "saved":
      return states.saved(message.key, message.date).then(() => null);
    case "submission": {
      const submission = readSubmission(message.submission);
      return submission
        ? submissions.record(message.key, submission).then(() => null)
        : Promise.resolve(null);
    }
  }
}

function ask(message: Message): Promise<unknown> {
  // A Save takes the problem's buffered Submissions along.
  return message.type === "save" ? submissions.save(message.body) : askLeetlog(message, leetlog);
}

const ownPages = chrome.runtime.getURL("");

chrome.runtime.onMessage.addListener((message: unknown, sender, sendResponse) => {
  // Only the Extension itself: its pages and its content scripts.
  if (sender.id !== chrome.runtime.id) return false;
  // The panel (an Extension page), not a content script inside another site's page.
  const fromPanel = sender.url?.startsWith(ownPages) ?? false;
  if (isStateMessage(message)) {
    // Only a Save in the panel marks a problem saved.
    if (message.type === "saved" && !fromPanel) return false;
    remember(message).then(sendResponse, () => sendResponse(null));
    return true;
  }
  // LeetLog is asked by the panel only.
  if (!isMessage(message) || !fromPanel) return false;
  ask(message).then(sendResponse, () => sendResponse({ kind: "network" }));
  return true;
});

installImport(__LEETLOG_URL__);
