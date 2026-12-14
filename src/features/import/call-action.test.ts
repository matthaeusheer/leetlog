import { describe, expect, it, vi } from "vitest";
import { callAction } from "./call-action";

const stale = Object.assign(new Error("Server Action was not found"), { stale: true });
const deps = (reloadedAt: number | null = null) => {
  let mark = reloadedAt;
  return {
    isStale: (error: unknown) => (error as { stale?: boolean })?.stale === true,
    reload: vi.fn(),
    sleep: vi.fn(async () => {}),
    now: () => 100_000,
    reloadedAt: () => mark,
    markReload: (at: number) => {
      mark = at;
    },
    log: vi.fn(),
  };
};

describe("callAction: a server call on the Import page that never leaves it stuck", () => {
  it("passes an answer through", async () => {
    const d = deps();
    await expect(callAction(async () => ({ ok: true, data: 1 }), d)).resolves.toEqual({
      ok: true,
      data: 1,
    });
  });

  it("reloads once when LeetLog was redeployed since the page loaded", async () => {
    const d = deps();
    const result = await callAction(async () => Promise.reject(stale), d);
    expect(d.reload).toHaveBeenCalledOnce();
    expect(result).toBeNull();
  });

  it("asks for a reload instead of looping when it just reloaded", async () => {
    const d = deps(90_000);
    const result = await callAction(async () => Promise.reject(stale), d);
    expect(d.reload).not.toHaveBeenCalled();
    expect(result).toEqual({ ok: false, error: "LeetLog was updated. Reload the page." });
  });

  it("tries once more after a blip, then says LeetLog can't be reached and logs why", async () => {
    const d = deps();
    let calls = 0;
    const flaky = async () => {
      calls++;
      if (calls === 1) throw new Error("Failed to fetch");
      return { ok: true as const, data: 2 };
    };
    await expect(callAction(flaky, d)).resolves.toEqual({ ok: true, data: 2 });

    const down = deps();
    const result = await callAction(async () => Promise.reject(new Error("Failed to fetch")), down);
    expect(down.sleep).toHaveBeenCalledOnce();
    expect(result).toEqual({ ok: false, error: "LeetLog can't be reached. Try again." });
    expect(down.log).toHaveBeenCalled();
  });
});
