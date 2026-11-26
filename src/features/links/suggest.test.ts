import { describe, expect, it } from "vitest";
import { orderSuggestions } from "./suggest";

const item = (id: string, updatedAt: string, sameTopic = false) => ({ id, updatedAt, sameTopic });

describe("orderSuggestions", () => {
  it("puts items sharing the Topic first, each group most recently updated first", () => {
    const ordered = orderSuggestions(
      [
        item("old-other", "2026-01-01T00:00:00Z"),
        item("old-same", "2026-02-01T00:00:00Z", true),
        item("new-other", "2026-11-01T00:00:00Z"),
        item("new-same", "2026-10-01T00:00:00Z", true),
      ],
      10,
    );
    expect(ordered.map((entry) => entry.id)).toEqual([
      "new-same",
      "old-same",
      "new-other",
      "old-other",
    ]);
  });

  it("lists an item found both as same-Topic and as recent once, with the same-Topic items", () => {
    const ordered = orderSuggestions(
      [
        item("a", "2026-11-01T00:00:00Z"),
        item("b", "2026-10-01T00:00:00Z"),
        item("b", "2026-10-01T00:00:00Z", true),
      ],
      10,
    );
    expect(ordered.map((entry) => entry.id)).toEqual(["b", "a"]);
  });

  it("offers at most the limit, dropping the least relevant", () => {
    const ordered = orderSuggestions(
      [
        item("other", "2026-11-01T00:00:00Z"),
        item("same", "2026-01-01T00:00:00Z", true),
        item("older", "2026-03-01T00:00:00Z"),
      ],
      2,
    );
    expect(ordered.map((entry) => entry.id)).toEqual(["same", "other"]);
  });
});
