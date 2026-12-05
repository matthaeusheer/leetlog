/**
 * The content script on LeetCode and NeetCode problem pages (isolated world): knows the page's
 * problem, counts its Active time, notes an opened solution, and opens the Log panel drawer on an
 * Accepted submission reported by the detector (`detector/main.ts`).
 */
import { todayIso } from "@/lib/dates";
import type { ProblemFacts, ProblemSite } from "@/lib/extension/problem-facts";
import { draftKey } from "../panel/log-form";
import { opensOnAccept, type ProblemState, prefillOf } from "../problem-state";
import type { StateMessage, TabProblem } from "../protocol";
import { type Clock, startClock, takeSeconds, turned } from "./active-time";
import { createDrawer } from "./drawer";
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

/** The problem this tab is on now, its key once its facts are known, and its clock. */
let current: { page: ProblemPage; key: string | null; facts: ProblemFacts | null } | null = null;
let clock: Clock = startClock(visible(), Date.now());
/** Keys this page saw an Accepted submission for (the popup's Solved? guess). */
const accepted = new Set<string>();

/** Hands the counted seconds to the problem they were counted on. */
async function flush() {
  // Until the problem is known, the seconds wait on the clock.
  if (!current?.key) return;
  const [seconds, next] = takeSeconds(clock, Date.now());
  clock = next;
  if (seconds > 0) await tell({ type: "active-time", key: current.key, seconds });
}

async function onLocation() {
  const page = pageOf(location.hostname, location.pathname);
  if (page && current && page.slug === current.page.slug) {
    current.page = page;
  } else {
    // Another problem (single-page navigation): the time so far belongs to the one before.
    flush();
    current = page ? { page, key: null, facts: null } : null;
    if (!page) return;
    const facts = await factsOf(page);
    if (current?.page.slug !== page.slug) return;
    current.facts = facts;
    current.key = draftKey(facts);
  }
  if (current?.key && current.page.solutions) tell({ type: "saw-solutions", key: current.key });
}

const drawer = createDrawer();

async function onAccepted(site: ProblemSite, slug: string) {
  if (site !== pageOf(location.hostname, location.pathname)?.site) return;
  const facts = await factsOf({ site, slug, solutions: false });
  const key = draftKey(facts);
  accepted.add(key);
  await flush();
  const state = await tell<ProblemState>({ type: "problem-state", key });
  const today = todayIso();
  if (!state || !opensOnAccept(state, today)) return;
  drawer.show(facts, key, prefillOf(state, { accepted: true, today }));
}

window.addEventListener("message", (event) => {
  // Only the detector, from this very page.
  if (event.source !== window || event.origin !== location.origin) return;
  const data: unknown = event.data;
  if (typeof data !== "object" || data === null) return;
  const { source, type, site, slug } = data as Record<string, unknown>;
  if (source !== "leetlog-detector" || type !== "accepted") return;
  if ((site !== "leetcode" && site !== "neetcode") || typeof slug !== "string" || !slug) return;
  onAccepted(site, slug);
});

// The toolbar popup asks which problem this page is about.
chrome.runtime.onMessage.addListener((message: unknown, sender, sendResponse) => {
  if (sender.id !== chrome.runtime.id || (message as { type?: unknown })?.type !== "problem")
    return false;
  (async (): Promise<TabProblem | null> => {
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

document.addEventListener("visibilitychange", () => {
  clock = turned(clock, visible(), Date.now());
  if (!visible()) flush();
});
window.addEventListener("pagehide", flush);
setInterval(() => {
  if (visible()) flush();
}, FLUSH_MS);

// LeetCode and NeetCode are single-page apps: follow the URL.
let href = location.href;
setInterval(() => {
  if (location.href === href) return;
  href = location.href;
  onLocation();
}, URL_POLL_MS);
window.addEventListener("popstate", () => {
  href = location.href;
  onLocation();
});
onLocation();
