/**
 * A Server Action call from the Import page that never leaves the page stuck (#476). Test
 * redeploys on every merge: a page loaded before that can't call the new deployment's actions
 * (Next's "unrecognized action"), so it reloads once (the Extension's cache makes that instant).
 * Anything else is tried once more, then becomes an error the page shows with Read again.
 */

import { unstable_isUnrecognizedActionError } from "next/navigation";

type Failure = { ok: false; error: string };

export type CallDeps = {
  /** The call failed because page and server are from different deployments. */
  isStale(error: unknown): boolean;
  reload(): void;
  sleep(ms: number): Promise<void>;
  now(): number;
  /** When this page last reloaded itself for that reason (null: never). */
  reloadedAt(): number | null;
  markReload(at: number): void;
  log(error: unknown): void;
};

/** A second stale answer this soon after reloading for one: ask, don't loop. */
const RELOAD_GUARD_MS = 30_000;
const RETRY_MS = 1_500;

/** The action's answer; a failure to show; or null while the page reloads itself. */
export async function callAction<T extends { ok: boolean }>(
  action: () => Promise<T>,
  deps: CallDeps,
): Promise<T | Failure | null> {
  for (let attempt = 0; ; attempt++) {
    try {
      return await action();
    } catch (error) {
      deps.log(error);
      if (deps.isStale(error)) {
        const last = deps.reloadedAt();
        if (last !== null && deps.now() - last < RELOAD_GUARD_MS) {
          return { ok: false, error: "LeetLog was updated. Reload the page." };
        }
        deps.markReload(deps.now());
        deps.reload();
        return null;
      }
      if (attempt >= 1) return { ok: false, error: "LeetLog can't be reached. Try again." };
      await deps.sleep(RETRY_MS);
    }
  }
}

const RELOAD_KEY = "leetlog.import.reloadedAt";

/** The browser: Next's own check for a deployment mismatch; the guard lives in sessionStorage. */
export const pageCallDeps: CallDeps = {
  isStale: unstable_isUnrecognizedActionError,
  reload: () => window.location.reload(),
  sleep: (ms) => new Promise((resolve) => window.setTimeout(resolve, ms)),
  now: () => Date.now(),
  reloadedAt: () => {
    const value = Number(window.sessionStorage.getItem(RELOAD_KEY));
    return value > 0 ? value : null;
  },
  markReload: (at) => window.sessionStorage.setItem(RELOAD_KEY, String(at)),
  log: (error) => console.error("Import: a call to LeetLog failed", error),
};
