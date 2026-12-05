import { describe, expect, it } from "vitest";
import { parsePriceFeedback } from "./price-feedback";

/** Form data as the browser sends it. */
function form(fields: Record<string, string>): FormData {
  const data = new FormData();
  for (const [key, value] of Object.entries(fields)) data.set(key, value);
  return data;
}

describe("parsePriceFeedback", () => {
  it("turns a Pro price in dollars into cents", () => {
    expect(parsePriceFeedback(form({ plan: "pro", price: "3", note: "" }))).toEqual({
      ok: true,
      row: { plan: "pro", price_cents: 300, note: null },
    });
  });

  it.each([["free"], ["Pro"], ["enterprise"], [""]])("rejects the Plan %j", (plan) => {
    expect(parsePriceFeedback(form({ plan, price: "3" })).ok).toBe(false);
  });

  it("rejects a missing Plan", () => {
    expect(parsePriceFeedback(form({ price: "3" })).ok).toBe(false);
  });

  it.each([
    ["0", 0],
    ["2.5", 250],
    ["2.99", 299],
    ["0.1", 10],
    [" 60 ", 6000],
    ["1000", 100_000],
    ["1000.00", 100_000],
  ])("reads the price %j as %i cents", (price, cents) => {
    const parsed = parsePriceFeedback(form({ plan: "lifetime", price }));
    expect(parsed).toEqual({
      ok: true,
      row: { plan: "lifetime", price_cents: cents, note: null },
    });
  });

  it.each([
    ["empty", ""],
    ["negative", "-1"],
    ["over 1000", "1000.01"],
    ["huge", "99999999"],
    ["three decimals", "2.999"],
    ["not a number", "five"],
    ["exponent", "1e3"],
    ["hex", "0x10"],
    ["a trailing dot", "5."],
  ])("rejects a %s price", (_label, price) => {
    expect(parsePriceFeedback(form({ plan: "pro", price })).ok).toBe(false);
  });

  it("rejects a missing price", () => {
    expect(parsePriceFeedback(form({ plan: "pro" })).ok).toBe(false);
  });

  /** The note a form parses to (fails the test when the form is rejected). */
  function noteOf(note: string): string | null {
    const parsed = parsePriceFeedback(form({ plan: "pro", price: "3", note }));
    if (!parsed.ok || !parsed.row) throw new Error(`not stored: ${note}`);
    return parsed.row.note;
  }

  it("keeps a note, trimmed", () => {
    expect(noteOf("  Student budget.\n")).toBe("Student budget.");
  });

  it("stores a blank note as none", () => {
    expect(noteOf("   ")).toBeNull();
  });

  it("caps a note at 500 characters", () => {
    expect(noteOf("x".repeat(800))).toBe("x".repeat(500));
  });

  it("caps by characters, never splitting one", () => {
    expect(noteOf("😀".repeat(600))).toBe("😀".repeat(500));
  });

  it("accepts a filled honeypot without anything to store", () => {
    const filled = { plan: "pro", price: "3", website: "https://spam.example" };
    expect(parsePriceFeedback(form(filled))).toEqual({ ok: true, row: null });
  });

  it("accepts a filled honeypot even with nonsense in the rest", () => {
    expect(parsePriceFeedback(form({ plan: "x", price: "-1", website: "x" }))).toEqual({
      ok: true,
      row: null,
    });
  });

  it("stores an answer whose honeypot is empty", () => {
    const parsed = parsePriceFeedback(form({ plan: "pro", price: "3", website: "" }));
    expect(parsed.ok && parsed.row).toEqual({ plan: "pro", price_cents: 300, note: null });
  });
});
