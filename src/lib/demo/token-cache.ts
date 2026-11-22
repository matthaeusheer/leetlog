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
    invalidate() {
      cached = null;
    },
  };
}
