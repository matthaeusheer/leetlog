import { describe, expect, it, vi } from "vitest";
import { bridgeOpenTabs } from "./open-tabs";

const tabs = (...ids: (number | undefined)[]) => ids.map((id) => ({ id }));

function browser(open: { id?: number }[]) {
  return {
    query: vi.fn(async (_url: string) => open),
    inject: vi.fn(async (_tabId: number) => {}),
  };
}

describe("bridgeOpenTabs: LeetLog tabs open when the Extension is installed or updated", () => {
  it("starts the Import bridge in every open LeetLog tab, so none needs a reload", async () => {
    const api = browser(tabs(4, 7));
    await bridgeOpenTabs(api, "https://test.leetlog.dev", "install");
    expect(api.query).toHaveBeenCalledWith("https://test.leetlog.dev/*");
    expect(api.inject.mock.calls).toEqual([[4], [7]]);
  });

  it("does the same after an update, whose old scripts no longer answer", async () => {
    const api = browser(tabs(4));
    await bridgeOpenTabs(api, "https://leetlog.dev", "update");
    expect(api.inject.mock.calls).toEqual([[4]]);
  });

  it("leaves tabs alone on a browser update: their scripts still answer", async () => {
    const api = browser(tabs(4));
    await bridgeOpenTabs(api, "https://leetlog.dev", "chrome_update");
    expect(api.query).not.toHaveBeenCalled();
    expect(api.inject).not.toHaveBeenCalled();
  });

  it("skips tabs without an id and carries on past a tab it can't reach", async () => {
    const api = browser(tabs(undefined, 4, 7));
    api.inject.mockImplementationOnce(async () => {
      throw new Error("Cannot access contents of the page");
    });
    await bridgeOpenTabs(api, "https://leetlog.dev", "install");
    expect(api.inject.mock.calls).toEqual([[4], [7]]);
  });

  it("does nothing when the tabs can't be listed", async () => {
    const api = browser([]);
    api.query.mockRejectedValueOnce(new Error("no access"));
    await expect(bridgeOpenTabs(api, "https://leetlog.dev", "install")).resolves.toBeUndefined();
    expect(api.inject).not.toHaveBeenCalled();
  });
});
