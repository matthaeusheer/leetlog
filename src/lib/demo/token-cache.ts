/** A demo sign-in: the access token, when it expires (ms epoch) and the demo user. */
export type DemoSession<U> = { accessToken: string; expiresAt: number; user: U };

/** Refresh this long before the token really expires. */
export const REFRESH_MARGIN_MS = 5 * 60 * 1000;

export class DemoUnavailableError extends Error {
  constructor(cause?: unknown) {
    super("Demo is unavailable");
    this.name = "DemoUnavailableError";
    this.cause = cause;
  }
}

/**
 * Keeps one demo session in memory until shortly before it expires, so the
 * demo does not sign in on every request. A failed sign-in is retried once;
 * after that the caller gets a `DemoUnavailableError`. Concurrent callers
 * share one in-flight sign-in.
 */
export function createTokenCache<U>({
  signIn,
  now = Date.now,
}: {
  signIn: () => Promise<DemoSession<U>>;
  now?: () => number;
}) {
  let cached: DemoSession<U> | null = null;
  let inflight: Promise<DemoSession<U>> | null = null;

  async function fill(): Promise<DemoSession<U>> {
    let lastError: unknown;
    for (let attempt = 0; attempt < 2; attempt++) {
      try {
        return await signIn();
      } catch (error) {
        lastError = error;
      }
    }
    throw new DemoUnavailableError(lastError);
  }

  return {
    async get(): Promise<DemoSession<U>> {
      if (cached && cached.expiresAt - REFRESH_MARGIN_MS > now()) return cached;
      inflight ??= fill()
        .then((session) => {
          cached = session;
          return session;
        })
        .finally(() => {
          inflight = null;
        });
      return inflight;
    },
    /** Drop the cached session (e.g. after an auth error) so the next `get` signs in again. */
    invalidate(rejectedToken?: string) {
      // Concurrent requests can all see the same rejection: only the first drops the
      // cache, the rest must not discard the fresh token it already put there.
      if (rejectedToken !== undefined && cached?.accessToken !== rejectedToken) return;
      cached = null;
    },
  };
}

/** Clock skew tolerated between the auth service and the API that checks `iat`. */
export const IAT_SKEW_MS = 1500;

/**
 * How long to wait before a freshly issued token is safe to use. PostgREST
 * rejects a JWT whose `iat` is ahead of its own clock ("JWT issued at
 * future"), which a first request right after sign-in can trip on by a
 * fraction of a second. Returns 0 for tokens that are not that fresh or
 * cannot be read.
 */
export function msUntilUsable(accessToken: string, now: number): number {
  try {
    const part = accessToken.split(".")[1] ?? "";
    const payload = JSON.parse(Buffer.from(part, "base64url").toString());
    if (typeof payload.iat !== "number") return 0;
    return Math.max(0, Math.min(IAT_SKEW_MS, payload.iat * 1000 + IAT_SKEW_MS - now));
  } catch {
    return 0;
  }
}
