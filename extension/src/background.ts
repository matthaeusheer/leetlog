/**
 * The Extension's service worker: the only part that talks to LeetLog. Its requests carry the
 * browser's LeetLog session cookie (ADR 0018); a panel inside another site's page could not send
 * it (third-party), so the panel asks here (`protocol.ts`). It also keeps each problem's session
 * state (`problem-state.ts`) for the content scripts, which cannot reach session storage.
 */
import { askLeetlog } from "./api";
import { isObject } from "./is-object";
import { problemStates } from "./problem-state";
import type { Message, StateMessage } from "./protocol";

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
    default:
      return false;
  }
}

const states = problemStates({
  get: (key) => chrome.storage.session.get(key),
  set: (items) => chrome.storage.session.set(items),
  remove: (key) => chrome.storage.session.remove(key),
});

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
  }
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
  askLeetlog(message, { origin: __LEETLOG_URL__, fetch: (url, init) => fetch(url, init) }).then(
    sendResponse,
  );
  return true;
});
