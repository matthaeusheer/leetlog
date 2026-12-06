import { describe, expect, it } from "vitest";
import {
  buildFeedbackIssue,
  checkFeedback,
  feedbackEnvironment,
  feedbackPath,
  summarizeBrowser,
} from "./issue";

const CHROME_MAC =
  "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/142.0.0.0 Safari/537.36";
const context = { path: "/tracker", environment: "Production", userAgent: CHROME_MAC } as const;

describe("buildFeedbackIssue", () => {
  it("titles the issue with the first non-empty line", () => {
    const issue = buildFeedbackIssue({
      kind: null,
      text: "\n  \n  The graph is blank  \nafter I filter by topic",
      context,
    });
    expect(issue.title).toBe("The graph is blank");
  });

  it("cuts a long first line to 70 characters with an ellipsis", () => {
    const line = "a".repeat(100);
    const { title } = buildFeedbackIssue({ kind: null, text: line, context });
    expect(title).toBe(`${"a".repeat(69)}…`);
    expect([...title]).toHaveLength(70);
  });

  it("keeps a first line of exactly 70 characters", () => {
    const line = "b".repeat(70);
    expect(buildFeedbackIssue({ kind: null, text: line, context }).title).toBe(line);
  });

  it("labels by kind, always customer-feedback", () => {
    const labels = (kind: "bug" | "idea" | "other" | null) =>
      buildFeedbackIssue({ kind, text: "x", context }).labels;
    expect(labels("bug")).toEqual(["customer-feedback", "bug"]);
    expect(labels("idea")).toEqual(["customer-feedback", "enhancement"]);
    expect(labels("other")).toEqual(["customer-feedback"]);
    expect(labels(null)).toEqual(["customer-feedback"]);
  });

  it("writes the user message under its heading, a context table and the footer", () => {
    const { body } = buildFeedbackIssue({
      kind: "bug",
      text: "Save fails\n\nEvery time.",
      context,
    });
    expect(body).toBe(
      [
        "**User message**",
        "",
        "Save fails",
        "",
        "Every time.",
        "",
        "| | |",
        "| --- | --- |",
        "| Kind | Bug |",
        "| Page | `/tracker` |",
        "| Environment | Production |",
        "| Browser | Chrome 142 on macOS |",
        "",
        "Sent with the LeetLog feedback form",
      ].join("\n"),
    );
  });

  it("shows a missing kind as a dash", () => {
    const { body } = buildFeedbackIssue({ kind: null, text: "x", context });
    expect(body).toContain("| Kind | — |");
  });

  it("neutralises @ mentions in the text and the title", () => {
    const issue = buildFeedbackIssue({
      kind: null,
      text: "@octocat please look, cc @org/team, mail me@example.com",
      context,
    });
    expect(issue.body).not.toMatch(/(^|[^\w])@[A-Za-z0-9]/);
    expect(issue.body).toContain("@‍octo");
    expect(issue.body).toContain("me@example.com");
    expect(issue.title).not.toMatch(/(^|[^\w])@[A-Za-z0-9]/);
  });

  it("embeds a screenshot when given", () => {
    const { body } = buildFeedbackIssue({
      kind: null,
      text: "x",
      screenshotUrl: "https://raw.githubusercontent.com/o/r/abc/shot.webp",
      context,
    });
    expect(body).toContain(
      "**Screenshot**\n\n![Screenshot](https://raw.githubusercontent.com/o/r/abc/shot.webp)\n\n| | |",
    );
  });
});

describe("checkFeedback", () => {
  it("accepts a known kind or none, with the text trimmed", () => {
    expect(checkFeedback({ kind: "idea", text: "  Dark graph  " })).toEqual({
      ok: true,
      value: { kind: "idea", text: "Dark graph" },
    });
    expect(checkFeedback({ kind: null, text: "x" })).toMatchObject({ ok: true });
  });

  it("refuses empty, overlong text and unknown kinds", () => {
    expect(checkFeedback({ kind: null, text: "   " }).ok).toBe(false);
    expect(checkFeedback({ kind: null, text: "a".repeat(5001) }).ok).toBe(false);
    expect(checkFeedback({ kind: null, text: "a".repeat(5000) }).ok).toBe(true);
    expect(checkFeedback({ kind: "praise", text: "x" }).ok).toBe(false);
    expect(checkFeedback({ kind: null, text: 42 }).ok).toBe(false);
    expect(checkFeedback(null).ok).toBe(false);
  });
});

describe("feedbackPath", () => {
  it("keeps the path only", () => {
    expect(feedbackPath("/tracker?q=two#row-3")).toBe("/tracker");
    expect(feedbackPath("/templates")).toBe("/templates");
  });

  it("refuses anything that is not an app path", () => {
    expect(feedbackPath("https://evil.example/")).toBeNull();
    expect(feedbackPath("//evil.example")).toBeNull();
    expect(feedbackPath(`/${"a".repeat(200)}`)).toBeNull();
    expect(feedbackPath(undefined)).toBeNull();
  });
});

describe("feedbackEnvironment", () => {
  it("names Production, Test and Local", () => {
    expect(feedbackEnvironment({ VERCEL_ENV: "production" })).toBe("Production");
    expect(feedbackEnvironment({ VERCEL_ENV: "preview" })).toBe("Test");
    expect(feedbackEnvironment({})).toBe("Local");
  });
});

describe("summarizeBrowser", () => {
  it.each([
    [CHROME_MAC, "Chrome 142 on macOS"],
    [
      "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/141.0.0.0 Safari/537.36 Edg/141.0.0.0",
      "Edge 141 on Windows",
    ],
    [
      "Mozilla/5.0 (X11; Linux x86_64; rv:133.0) Gecko/20100101 Firefox/133.0",
      "Firefox 133 on Linux",
    ],
    [
      "Mozilla/5.0 (iPhone; CPU iPhone OS 18_1 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.1 Mobile/15E148 Safari/604.1",
      "Safari 18 on iOS",
    ],
    [
      "Mozilla/5.0 (Linux; Android 15; Pixel 9) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/142.0.0.0 Mobile Safari/537.36",
      "Chrome 142 on Android",
    ],
    ["", "Unknown"],
    ["curl/8.5.0", "Unknown"],
  ])("%s", (ua, expected) => {
    expect(summarizeBrowser(ua)).toBe(expected);
  });
});
