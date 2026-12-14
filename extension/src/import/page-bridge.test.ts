import { describe, expect, it } from "vitest";
import { FROM_EXTENSION, pageMessage, readExtensionMessage } from "@/lib/import/bridge";
import { pageRequest, toPage, whenLost } from "./page-bridge";

const ORIGIN = "https://leetlog.dev";
const self = {};

describe("pageRequest: what the Import page asks the Extension", () => {
  it("reads ping and start from this very page", () => {
    expect(
      pageRequest({ source: self, origin: ORIGIN, data: pageMessage("ping") }, self, ORIGIN),
    ).toBe("ping");
    expect(
      pageRequest({ source: self, origin: ORIGIN, data: pageMessage("start") }, self, ORIGIN),
    ).toBe("start");
  });

  it("ignores other windows, other origins and other messages", () => {
    const frame = {};
    expect(
      pageRequest({ source: frame, origin: ORIGIN, data: pageMessage("start") }, self, ORIGIN),
    ).toBeNull();
    expect(
      pageRequest(
        { source: self, origin: "https://evil.example", data: pageMessage("start") },
        self,
        ORIGIN,
      ),
    ).toBeNull();
    expect(
      pageRequest(
        { source: self, origin: ORIGIN, data: { source: FROM_EXTENSION, type: "ready" } },
        self,
        ORIGIN,
      ),
    ).toBeNull();
    expect(pageRequest({ source: self, origin: ORIGIN, data: "start" }, self, ORIGIN)).toBeNull();
  });
});

describe("toPage: the background's news, as the page reads it", () => {
  const sites = [{ site: "leetcode", state: "reading", read: 20 }];

  it("passes progress and history on, marked as the Extension's", () => {
    const progress = toPage({ type: "progress", sites });
    expect(progress).toEqual({ source: FROM_EXTENSION, type: "progress", sites });
    expect(readExtensionMessage(progress)).toEqual(progress);

    const history = { problems: [], submissions: [] };
    const message = toPage({ type: "history", sites, history });
    expect(readExtensionMessage(message)).toEqual({
      source: FROM_EXTENSION,
      type: "history",
      sites,
      history,
    });
  });

  it("drops anything else", () => {
    expect(
      toPage({ type: "progress", sites: [{ site: "elsewhere", state: "done", read: 1 }] }),
    ).toBeNull();
    expect(toPage({ type: "ready" })).toBeNull();
    expect(toPage(null)).toBeNull();
  });
});

describe("whenLost: the background went away during a read", () => {
  it("tells the page what was still under way failed, so it offers Retry", () => {
    expect(
      whenLost([
        { site: "leetcode", state: "done", read: 49 },
        { site: "neetcode", state: "reading", read: 12 },
      ]),
    ).toEqual({
      source: FROM_EXTENSION,
      type: "progress",
      sites: [
        { site: "leetcode", state: "done", read: 49 },
        { site: "neetcode", state: "failed", read: 12 },
      ],
    });
  });

  it("fails both sites when nothing came yet", () => {
    expect(whenLost([])?.sites.map((s) => s.state)).toEqual(["failed", "failed"]);
  });

  it("says nothing once the read had ended", () => {
    expect(
      whenLost([
        { site: "leetcode", state: "done", read: 49 },
        { site: "neetcode", state: "signed_out", read: 0 },
      ]),
    ).toBeNull();
  });
});
