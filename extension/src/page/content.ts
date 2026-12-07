/**
 * The content script on LeetCode and NeetCode (isolated world): knows the problem page's
 * problem, counts its Active time, notes an opened solution, hands each Submission the detector
 * (`detector/main.ts`) reports to the background, and opens the in-page Log panel on an Accepted
 * one. For the Import it makes the history calls the background asks for, in this tab.
 */
import { todayIso } from "@/lib/dates";
import type { ProblemFacts, ProblemSite } from "@/lib/extension/problem-facts";
import { firebaseToken, tokenKeeper } from "../import/neetcode-token";
import { fetchNeetcode, fetchSubmissions, readTabFetch } from "../import/tab-fetch";
import { isObject } from "../is-object";
import { draftKey } from "../problem-key";
import { opensOnAccept, type ProblemState, prefillOf } from "../problem-state";
import { readTabMessage, type StateMessage, type TabProblem } from "../protocol";
import { isProblemSite, SITE_ORIGINS } from "../sites";
import { type Clock, startClock, takeSeconds, turned } from "./active-time";
import { firebaseRecords } from "./firebase-store";
import { createPagePanel } from "./page-panel";
import { type ProblemPage, pageOf, resolveFacts } from "./problem-page";

const FLUSH_MS = 15_000;
const URL_POLL_MS = 1_000;

async function tell<T = null>(message: StateMessage): Promise<T | null> {
  try {
    return ((await chrome.runtime.sendMessage(message)) as T) ?? null;
  } catch {
    // The Extension was reloaded or updated: this page's script is orphaned.
    return null;
  }
}

async function graphql(body: unknown): Promise<unknown> {
  const response = await fetch("https://leetcode.com/graphql", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
    credentials: "include",
  });
  if (!response.ok) throw new Error(`LeetCode answered ${response.status}`);
  return response.json();
}

/** Facts per page slug, asked once. */
const factsBySlug = new Map<string, Promise<ProblemFacts>>();
function factsOf(page: ProblemPage): Promise<ProblemFacts> {
  const id = `${page.site}:${page.slug}`;
  let facts = factsBySlug.get(id);
  if (!facts) {
    facts = resolveFacts(page, { title: document.title, graphql });
    factsBySlug.set(id, facts);
  }
  return facts;
}

const visible = () => document.visibilityState === "visible";
const currentPage = () => pageOf(location.origin, location.pathname);

/** The problem this tab is on now, and its key once its facts are known. */
let current: { page: ProblemPage; key: string | null } | null = null;
/** Active time on `current`; seconds before its key is known wait on it. */
let clock: Clock = startClock(visible(), Date.now());
/** Keys this page saw an Accepted submission for (the popup's Solved? guess). */
const accepted = new Set<string>();

/** Hands the counted seconds to the current problem. */
async function flush() {
  if (!current?.key) return;
  const [seconds, next] = takeSeconds(clock, Date.now());
  clock = next;
  if (seconds > 0) await tell({ type: "active-time", key: current.key, seconds });
}

/** Counting starts again: another problem, no problem, or its Attempt was saved. */
const restartClock = () => {
  clock = startClock(visible(), Date.now());
};

async function onLocation() {
  const page = currentPage();
  if (page && current && page.slug === current.page.slug && page.site === current.page.site) {
    current.page = page;
  } else {
    // Another problem (single-page navigation), or none: the time so far belongs to the one
    // before (lost if it was never known).
    void flush();
    restartClock();
    current = page ? { page, key: null } : null;
    if (!page) return;
    const facts = await factsOf(page);
    if (current?.page.slug !== page.slug || current.page.site !== page.site) return;
    current.key = draftKey(facts);
  }
  if (current?.key && current.page.solutions)
    void tell({ type: "saw-solutions", key: current.key });
}

const panel = createPagePanel({
  // Saved in the in-page panel: what was counted until now went into that Attempt.
  onSaved: (key) => {
    if (current?.key === key) restartClock();
  },
});

async function onAccepted(facts: ProblemFacts, key: string) {
  accepted.add(key);
  await flush();
  const state = await tell<ProblemState>({ type: "problem-state", key });
  const today = todayIso();
  if (!state || !opensOnAccept(state, today)) return;
  panel.show(facts, key, prefillOf(state, { accepted: true, today }));
}

async function onSubmission(site: ProblemSite, slug: string, submission: Record<string, unknown>) {
  if (site !== currentPage()?.site) return;
  const facts = await factsOf({ site, slug, solutions: false });
  const key = draftKey(facts);
  // Sent before the panel opens, so it reaches the background ahead of any Save (ADR 0021); not
  // awaited: an append to today's Attempt may be on its way to LeetLog.
  void tell({ type: "submission", key, submission: { ...submission, id: crypto.randomUUID() } });
  if (submission.status === "accepted") await onAccepted(facts, key);
}

window.addEventListener("message", (event) => {
  // Only the detector, from this very page.
  if (event.source !== window || event.origin !== location.origin || !isObject(event.data)) return;
  const { source, type, site, slug, submission, token } = event.data;
  if (source !== "leetlog-detector") return;
  if (type === "neetcode-token") {
    if (onNeetcode && typeof token === "string" && token) neetcodeTokens.capture(token);
    return;
  }
  if (type !== "submission") return;
  if (!isProblemSite(site) || typeof slug !== "string" || !slug || !isObject(submission)) return;
  void onSubmission(site, slug, submission);
});

// The toolbar popup opens and asks which problem this page is about. One panel at a time: the
// in-page one stores its draft and closes first, so the popup shows the same draft.
chrome.runtime.onMessage.addListener((message: unknown, sender, sendResponse) => {
  if (!readTabMessage(message, sender, chrome.runtime.id)) return false;
  (async (): Promise<TabProblem | null> => {
    await panel.closeForPopup();
    const page = current?.page;
    if (!page) return null;
    const facts = await factsOf(page);
    const key = draftKey(facts);
    await flush();
    const state = await tell<ProblemState>({ type: "problem-state", key });
    if (!state) return null;
    return { facts, prefill: prefillOf(state, { accepted: accepted.has(key), today: todayIso() }) };
  })().then(sendResponse, () => sendResponse(null));
  return true;
});

// The Import (#512, #513): each site's own history, read in this first-party tab, paced by the
// background. LeetCode: nothing but GET /api/submissions/. NeetCode: its three read calls, with
// the page's Firebase token, which stays here (memory only).
const onLeetcode = location.origin === SITE_ORIGINS.leetcode;
const onNeetcode = location.origin === SITE_ORIGINS.neetcode;
const neetcodeTokens = tokenKeeper({
  stored: async () => firebaseToken(await firebaseRecords(), Date.now()),
  now: () => Date.now(),
});
/** Asks the detector for the token the page last used (it may have been seen before we ran). */
const askDetectorForToken = () =>
  window.postMessage({ source: "leetlog-content", type: "neetcode-token" }, location.origin);
if (onNeetcode) askDetectorForToken();

chrome.runtime.onMessage.addListener((message: unknown, sender, sendResponse) => {
  const request = readTabFetch(message, sender, chrome.runtime.id);
  if (!request) return false;
  if (request.type === "import-ping") {
    if (!onLeetcode && !onNeetcode) return false;
    sendResponse(true);
    return false;
  }
  if (request.type === "import-page" && onLeetcode) {
    fetchSubmissions(request.offset, fetch).then(sendResponse, () => sendResponse(null));
    return true;
  }
  if (request.type === "import-neetcode" && onNeetcode) {
    const tokens = {
      get: async () => {
        const token = await neetcodeTokens.get();
        // None: the page may have one by the next try.
        if (!token) askDetectorForToken();
        return token;
      },
      refused: (token: string) => {
        neetcodeTokens.refused(token);
        askDetectorForToken();
      },
    };
    fetchNeetcode(request.call, tokens, fetch).then(sendResponse, () => sendResponse(null));
    return true;
  }
  return false;
});

document.addEventListener("visibilitychange", () => {
  clock = turned(clock, visible(), Date.now());
  if (!visible()) void flush();
});
window.addEventListener("pagehide", () => void flush());
setInterval(() => {
  if (visible()) void flush();
}, FLUSH_MS);

// LeetCode and NeetCode are single-page apps: follow the URL.
let href = location.href;
const followUrl = () => {
  if (location.href === href) return;
  href = location.href;
  void onLocation();
};
setInterval(followUrl, URL_POLL_MS);
window.addEventListener("popstate", followUrl);
void onLocation();
