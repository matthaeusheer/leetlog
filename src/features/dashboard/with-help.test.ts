import { describe, expect, it } from "vitest";
import { foldImported } from "./with-help";

describe("foldImported", () => {
  it("counts Imported Problems with help and drops the separate count", () => {
    expect(
      foldImported({ difficulty: "Easy", clean: 2, assisted: 1, imported: 3, total: 10 }),
    ).toEqual({ difficulty: "Easy", clean: 2, assisted: 4, total: 10 });
  });

  it("treats a missing imported count as none", () => {
    expect(foldImported({ name: "Arrays", clean: 1, assisted: 0, total: 4 })).toEqual({
      name: "Arrays",
      clean: 1,
      assisted: 0,
      total: 4,
    });
  });
});
