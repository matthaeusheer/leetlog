import { describe, expect, it } from "vitest";
import { exampleRows } from "./examples";

describe("exampleRows", () => {
  const rows = exampleRows(
    "t1",
    [
      { id: "old", title: "Kept", language: "python", code: "a" },
      { title: " ", language: "", code: "b" },
    ],
    () => "new-id",
  );

  it("gives every row an id, so one upsert can hold existing and new examples", () => {
    expect(rows.map((row) => row.id)).toEqual(["old", "new-id"]);
    // Same columns on every row: a column missing from some rows would be sent as null.
    expect(new Set(rows.map((row) => Object.keys(row).sort().join()))).toHaveProperty("size", 1);
  });

  it("orders them and fills a blank title and language", () => {
    expect(rows.map((row) => row.position)).toEqual([0, 1]);
    expect(rows[1]).toMatchObject({ title: "Example 2", language: "python", template_id: "t1" });
  });
});
