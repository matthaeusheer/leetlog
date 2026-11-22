import { describe, expect, it, vi } from "vitest";
import {
  createTokenCache,
  type DemoSession,
  DemoUnavailableError,
  REFRESH_MARGIN_MS,
} from "./token-cache";

const HOUR = 60 * 60 * 1000;

function setup(custom?: () => Promise<DemoSession<object>>) {
  let clock = 1_000_000;
  let n = 0;
  const signIn = vi.fn(
    custom ??
      (async () => ({ accessToken: `t${++n}`, expiresAt: clock + HOUR, user: { id: "demo" } })),
  );
  const cache = createTokenCache({ signIn, now: () => clock });
  return {
    cache,
    signIn,
    advance: (ms: number) => {
      clock += ms;
    },
  };
}

describe("demo token cache", () => {
  it("signs in once and reuses the session", async () => {
    const { cache, signIn } = setup();
    expect((await cache.get()).accessToken).toBe("t1");
    expect((await cache.get()).accessToken).toBe("t1");
    expect(signIn).toHaveBeenCalledTimes(1);
  });

  it("shares one sign-in between concurrent callers", async () => {
    const { cache, signIn } = setup();
    await Promise.all([cache.get(), cache.get(), cache.get()]);
    expect(signIn).toHaveBeenCalledTimes(1);
  });

  it("refreshes about five minutes before expiry", async () => {
    const { cache, signIn, advance } = setup();
    await cache.get();
    advance(HOUR - REFRESH_MARGIN_MS - 1000);
    expect((await cache.get()).accessToken).toBe("t1");
    advance(2000);
    expect((await cache.get()).accessToken).toBe("t2");
    expect(signIn).toHaveBeenCalledTimes(2);
  });

  it("retries a failed sign-in once", async () => {
    let calls = 0;
    const { cache, signIn } = setup(async () => {
      if (++calls === 1) throw new Error("boom");
      return { accessToken: "ok", expiresAt: Number.MAX_SAFE_INTEGER, user: {} };
    });
    expect((await cache.get()).accessToken).toBe("ok");
    expect(signIn).toHaveBeenCalledTimes(2);
  });

  it("gives up as DemoUnavailableError after the retry, and tries again on the next call", async () => {
    const { cache, signIn } = setup(async () => {
      throw new Error("down");
    });
    await expect(cache.get()).rejects.toBeInstanceOf(DemoUnavailableError);
    expect(signIn).toHaveBeenCalledTimes(2);
    await expect(cache.get()).rejects.toBeInstanceOf(DemoUnavailableError);
    expect(signIn).toHaveBeenCalledTimes(4);
  });

  it("signs in again after invalidate", async () => {
    const { cache } = setup();
    await cache.get();
    cache.invalidate();
    expect((await cache.get()).accessToken).toBe("t2");
  });
});
