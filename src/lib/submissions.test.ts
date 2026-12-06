import { describe, expect, it } from "vitest";
import {
  beats,
  codeGrammar,
  defaultSubmission,
  formatMemory,
  formatSubmitTime,
  languageLabel,
  newestFirst,
  submissionGist,
  verdict,
} from "./submissions";

describe("verdict", () => {
  it("names each judge result as LeetCode does, coloured by how it went", () => {
    expect(verdict("accepted")).toEqual({ label: "Accepted", tint: 150 });
    expect(verdict("wrong_answer")).toEqual({ label: "Wrong Answer", tint: 25 });
    expect(verdict("runtime_error")).toEqual({ label: "Runtime Error", tint: 25 });
    expect(verdict("compile_error")).toEqual({ label: "Compile Error", tint: 25 });
    expect(verdict("time_limit_exceeded")).toEqual({ label: "Time Limit Exceeded", tint: 50 });
    expect(verdict("memory_limit_exceeded")).toEqual({ label: "Memory Limit Exceeded", tint: 50 });
    expect(verdict("output_limit_exceeded")).toEqual({ label: "Output Limit Exceeded", tint: 50 });
    expect(verdict("other")).toEqual({ label: "Other", tint: null });
  });

  it("reads a status it does not know as other", () => {
    expect(verdict("presentation_error")).toEqual({ label: "Other", tint: null });
  });
});

describe("newestFirst", () => {
  it("lists the latest Submission on top", () => {
    const list = [
      { id: "a", submitted_at: "2026-12-05T13:53:54Z" },
      { id: "c", submitted_at: "2026-12-05T16:08:57+02:00" },
      { id: "b", submitted_at: "2026-12-05T14:04:23Z" },
    ];
    expect(newestFirst(list).map((s) => s.id)).toEqual(["c", "b", "a"]);
    expect(list.map((s) => s.id)).toEqual(["a", "c", "b"]);
  });
});

describe("defaultSubmission", () => {
  const at = (id: string, status: string, submitted_at: string) => ({ id, status, submitted_at });

  it("starts on the last Accepted", () => {
    const list = [
      at("a", "wrong_answer", "2026-12-05T13:53:54Z"),
      at("b", "accepted", "2026-12-05T14:04:23Z"),
      at("c", "accepted", "2026-12-05T14:20:00Z"),
      at("d", "wrong_answer", "2026-12-05T16:08:57Z"),
    ];
    expect(defaultSubmission(list)).toBe("c");
  });

  it("starts on the last one when none was Accepted", () => {
    const list = [
      at("a", "wrong_answer", "2026-12-05T13:53:54Z"),
      at("b", "time_limit_exceeded", "2026-12-05T14:04:23Z"),
    ];
    expect(defaultSubmission(list)).toBe("b");
  });

  it("goes by the time submitted, not the order given", () => {
    const list = [
      at("late", "accepted", "2026-12-05T18:00:00Z"),
      at("early", "accepted", "2026-12-05T09:00:00+00:00"),
    ];
    expect(defaultSubmission(list)).toBe("late");
  });

  it("has none to start on without Submissions", () => {
    expect(defaultSubmission([])).toBeNull();
  });
});

describe("submissionGist", () => {
  const base = { runtime_ms: null, passed_tests: null, total_tests: null };

  it("shows an Accepted one's runtime", () => {
    expect(
      submissionGist({
        ...base,
        status: "accepted",
        runtime_ms: 15,
        passed_tests: 96,
        total_tests: 96,
      }),
    ).toBe("15 ms");
  });

  it("shows how many tests a failed one passed", () => {
    expect(
      submissionGist({ ...base, status: "wrong_answer", passed_tests: 41, total_tests: 62 }),
    ).toBe("41 / 62");
    expect(
      submissionGist({ ...base, status: "runtime_error", passed_tests: 0, total_tests: 49 }),
    ).toBe("0 / 49");
  });

  it("falls back to the tests for an Accepted one without a runtime", () => {
    expect(submissionGist({ ...base, status: "accepted", passed_tests: 96, total_tests: 96 })).toBe(
      "96 / 96",
    );
  });

  it("shows nothing when the judge gave neither", () => {
    expect(submissionGist({ ...base, status: "compile_error" })).toBe("");
  });
});

describe("stats", () => {
  it("writes memory in MB, small amounts in KB", () => {
    expect(formatMemory(22754)).toBe("22.2 MB");
    expect(formatMemory(19233)).toBe("18.8 MB");
    expect(formatMemory(812)).toBe("812 KB");
  });

  it("says what share it beats, never rounding up to 100", () => {
    expect(beats(54.17)).toBe("beats 54%");
    expect(beats(99.8)).toBe("beats 99%");
    expect(beats(null)).toBeNull();
  });
});

describe("formatSubmitTime", () => {
  it("gives the time of day in the user's time zone, 24-hour", () => {
    expect(formatSubmitTime("2026-12-05T14:04:23+00:00", "Europe/Zurich")).toBe("15:04");
    expect(formatSubmitTime("2026-12-05T14:04:23+00:00", "America/New_York")).toBe("09:04");
  });
});

describe("languages", () => {
  it("names a language as LeetCode does", () => {
    expect(languageLabel("python3")).toBe("Python3");
    expect(languageLabel("cpp")).toBe("C++");
    expect(languageLabel("golang")).toBe("Go");
    expect(languageLabel("elixir")).toBe("elixir");
    expect(languageLabel(null)).toBeNull();
  });

  it("highlights with the matching grammar, else as plain text", () => {
    expect(codeGrammar("python3")).toBe("python");
    expect(codeGrammar("python")).toBe("python");
    expect(codeGrammar("golang")).toBe("go");
    expect(codeGrammar("java")).toBe("java");
    expect(codeGrammar("rust")).toBe("text");
    expect(codeGrammar(null)).toBe("text");
  });
});
