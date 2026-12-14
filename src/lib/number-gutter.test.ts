import { describe, expect, it } from "vitest";
import { gutterDigits } from "./number-gutter";

describe("gutterDigits", () => {
  it("fits the widest LeetCode number in view", () => {
    expect(gutterDigits([1, 39, 124])).toBe(3);
    expect(gutterDigits([1, 2, 9])).toBe(1);
    expect(gutterDigits([56, 1448, null])).toBe(4);
  });

  it("is 0 when nothing in view has a number, so no space is kept for one", () => {
    expect(gutterDigits([])).toBe(0);
    expect(gutterDigits([null, undefined, 0])).toBe(0);
  });

  it("never asks for more than 4 digits", () => {
    expect(gutterDigits([123456])).toBe(4);
  });
});
