import { describe, expect, it } from "vitest";
import { CARD_MARGIN, cardHeight, naturalHeight } from "./card-size";

describe("cardHeight", () => {
  it("fits the content", () => {
    expect(cardHeight(540, 900)).toBe(540);
  });

  it("stops at the viewport minus a margin above and below", () => {
    expect(cardHeight(1200, 900)).toBe(900 - 2 * CARD_MARGIN);
  });

  it("rounds up to whole pixels, so nothing is cut off", () => {
    expect(cardHeight(540.2, 900)).toBe(541);
  });

  it("is never negative in a tiny viewport", () => {
    expect(cardHeight(540, 10)).toBe(0);
  });
});

describe("naturalHeight", () => {
  it("is the panel's height when nothing scrolls", () => {
    expect(naturalHeight(480, [{ scrollHeight: 300, clientHeight: 300 }])).toBe(480);
  });

  it("adds what each scrolling region hides", () => {
    expect(
      naturalHeight(600, [
        { scrollHeight: 700, clientHeight: 400 },
        { scrollHeight: 50, clientHeight: 40 },
      ]),
    ).toBe(910);
  });
});
