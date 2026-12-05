import { describe, expect, it } from "vitest";
import { DEFAULT_LANGUAGE, languageOptions } from "./code-languages";

describe("languageOptions", () => {
  it("offers Python, stored as `python`", () => {
    expect(DEFAULT_LANGUAGE).toBe("python");
    expect(languageOptions("python")).toEqual([{ value: "python", label: "Python" }]);
  });

  it("keeps a stored language it does not know, as typed, so nothing is lost", () => {
    expect(languageOptions("rust")).toEqual([
      { value: "python", label: "Python" },
      { value: "rust", label: "rust" },
    ]);
  });

  it("adds nothing for an empty value", () => {
    expect(languageOptions("")).toEqual([{ value: "python", label: "Python" }]);
  });
});
