import { describe, expect, it, vi } from "vitest";
import { withTokenRetry } from "./retry-fetch";

function setup(statuses: number[]) {
  let n = 0;
  const base = vi.fn(
    async (_input: RequestInfo | URL, _init?: RequestInit) =>
      new Response(null, { status: statuses.shift() ?? 200 }),
  );
  const invalidate = vi.fn();
  const getToken = vi.fn(async () => `t${++n}`);
  const doFetch = withTokenRetry(getToken, invalidate, base as unknown as typeof fetch);
  const auth = (call: number) =>
    new Headers(base.mock.calls[call]?.[1]?.headers).get("Authorization");
  return { base, invalidate, doFetch, auth };
}

describe("withTokenRetry", () => {
  it("passes a good response through", async () => {
    const { doFetch, base, invalidate } = setup([200]);
    expect((await doFetch("http://x")).status).toBe(200);
    expect(base).toHaveBeenCalledTimes(1);
    expect(invalidate).not.toHaveBeenCalled();
  });

  it("drops the cache and retries once with a fresh token on 401", async () => {
    const { doFetch, base, invalidate, auth } = setup([401, 200]);
    expect((await doFetch("http://x")).status).toBe(200);
    expect(invalidate).toHaveBeenCalledTimes(1);
    expect(invalidate).toHaveBeenCalledWith("t1");
    expect(base).toHaveBeenCalledTimes(2);
    expect(auth(0)).toBe("Bearer t1");
    expect(auth(1)).toBe("Bearer t2");
  });

  it("does not retry a second rejection", async () => {
    const { doFetch, base } = setup([401, 401]);
    expect((await doFetch("http://x")).status).toBe(401);
    expect(base).toHaveBeenCalledTimes(2);
  });
});
