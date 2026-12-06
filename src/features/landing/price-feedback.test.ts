import { describe, expect, it } from "vitest";
import { parsePriceFeedback } from "./price-feedback";

/** Form data as the browser sends it. */
function form(fields: Record<string, string>): FormData {
  const data = new FormData();
  for (const [key, value] of Object.entries(fields)) data.set(key, value);
  return data;
}

/** The rows a form parses to (fails the test when the form is rejected). */
function rowsOf(fields: Record<string, string>) {
  const parsed = parsePriceFeedback(form(fields));
  if (!parsed.ok) throw new Error(`rejected: ${JSON.stringify(fields)}`);
  return parsed.rows;
}

describe("parsePriceFeedback", () => {
  it("turns a Pro price in dollars into one row in cents", () => {
    expect(rowsOf({ pro: "3", lifetime: "", note: "" })).toEqual([
      { plan: "pro", price_cents: 300, note: null },
    ]);
  });

  it("turns a Lifetime price into one row", () => {
    expect(rowsOf({ lifetime: "60" })).toEqual([
      { plan: "lifetime", price_cents: 6000, note: null },
    ]);
  });

  it("makes one row per Plan when both prices are given, each with the note", () => {
    expect(rowsOf({ pro: "3", lifetime: "50", note: "Student" })).toEqual([
      { plan: "pro", price_cents: 300, note: "Student" },
      { plan: "lifetime", price_cents: 5000, note: "Student" },
    ]);
  });

  it.each([
    ["no price at all", {}],
    ["both blank", { pro: " ", lifetime: "" }],
    ["only a note", { note: "Too much" }],
  ])("rejects %s", (_label, fields) => {
    expect(parsePriceFeedback(form(fields as Record<string, string>)).ok).toBe(false);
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
    expect(rowsOf({ lifetime: price })).toEqual([
      { plan: "lifetime", price_cents: cents, note: null },
    ]);
  });

  it.each([
    ["negative", "-1"],
    ["over 1000", "1000.01"],
    ["huge", "99999999"],
    ["three decimals", "2.999"],
    ["not a number", "five"],
    ["exponent", "1e3"],
    ["hex", "0x10"],
    ["a trailing dot", "5."],
  ])("rejects a %s price, even next to a valid one", (_label, price) => {
    expect(parsePriceFeedback(form({ pro: price })).ok).toBe(false);
    expect(parsePriceFeedback(form({ pro: "3", lifetime: price })).ok).toBe(false);
  });

  /** The note a form parses to. */
  const noteOf = (note: string) => rowsOf({ pro: "3", note })[0]?.note;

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
    expect(rowsOf({ pro: "3", website: "https://spam.example" })).toEqual([]);
  });

  it("accepts a filled honeypot even with nonsense in the rest", () => {
    expect(rowsOf({ pro: "-1", website: "x" })).toEqual([]);
  });

  it("stores an answer whose honeypot is empty", () => {
    expect(rowsOf({ pro: "3", website: "" })).toHaveLength(1);
  });
});
