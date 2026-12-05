/**
 * The Extension's service worker: the only part that talks to LeetLog. Its requests carry the
 * browser's LeetLog session cookie (ADR 0018); a panel inside another site's page could not send
 * it (third-party), so the panel asks here (`protocol.ts`).
 */
import { askLeetlog } from "./api";
import type { Message } from "./protocol";

const isMessage = (value: unknown): value is Message =>
  typeof value === "object" &&
  value !== null &&
  ((value as Message).type === "context" || (value as Message).type === "save");

chrome.runtime.onMessage.addListener((message: unknown, sender, sendResponse) => {
  // Only the Extension's own pages; content scripts arrive with #379.
  if (sender.id !== chrome.runtime.id || !isMessage(message)) return false;
  askLeetlog(message, { origin: __LEETLOG_URL__, fetch: (url, init) => fetch(url, init) }).then(
    sendResponse,
  );
  return true;
});
