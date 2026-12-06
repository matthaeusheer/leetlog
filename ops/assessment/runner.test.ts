import { existsSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { FAILURES, ModelRunError } from "./pipeline";
import { claudeArgs, modelEnv, parseClaudeOutput, runInEmptyDir } from "./runner";

describe("claudeArgs", () => {
  it("runs Claude headless with no tools, no MCP servers and the report schema", () => {
    const args = claudeArgs({ promptFile: "/opt/x/prompt.md", schema: { type: "object" } });

    expect(args).toEqual([
      "-p",
      "--tools",
      "",
      "--strict-mcp-config",
      "--no-session-persistence",
      "--system-prompt-file",
      "/opt/x/prompt.md",
      "--json-schema",
      '{"type":"object"}',
      "--output-format",
      "json",
    ]);
  });

  it("adds the model when one is configured", () => {
    const args = claudeArgs({ promptFile: "p.md", schema: {}, model: "opus" });

    expect(args.slice(-2)).toEqual(["--model", "opus"]);
  });
});

describe("parseClaudeOutput", () => {
  it("reads the structured output and the model that answered", () => {
    const stdout = JSON.stringify({
      type: "result",
      subtype: "success",
      is_error: false,
      result: "",
      structured_output: { v: 1 },
      modelUsage: { "claude-opus-5-5": { inputTokens: 10 } },
    });

    expect(parseClaudeOutput(stdout)).toEqual({
      output: { v: 1 },
      model: "claude-opus-5-5",
    });
  });

  it("names the model with the most output when several were used", () => {
    const stdout = JSON.stringify({
      is_error: false,
      structured_output: {},
      modelUsage: {
        "claude-haiku-4-5": { outputTokens: 20 },
        "claude-opus-5-5": { outputTokens: 900 },
      },
    });

    expect(parseClaudeOutput(stdout).model).toBe("claude-opus-5-5");
  });

  it.each([
    ["not JSON", "oops"],
    ["an error result", JSON.stringify({ is_error: true, subtype: "error_max_turns" })],
    ["no structured output", JSON.stringify({ is_error: false, result: "hi", modelUsage: {} })],
  ])("throws a ModelRunError for %s", (_, stdout) => {
    expect(() => parseClaudeOutput(stdout)).toThrow(ModelRunError);
  });
});

describe("modelEnv", () => {
  it("keeps the environment but the worker's own settings (database URLs)", () => {
    expect(
      modelEnv({ HOME: "/home/x", PATH: "/bin", ASSESSMENT_LOCAL_DB_URL: "postgres://secret" }),
    ).toEqual({ HOME: "/home/x", PATH: "/bin" });
  });
});

describe("runInEmptyDir", () => {
  it("passes stdin, returns stdout and runs in a fresh empty directory it deletes", async () => {
    const out = await runInEmptyDir({
      command: "sh",
      args: ["-c", 'cat; printf "|%s|" "$(ls -A | wc -l)"; pwd >&2'],
      input: "hello",
      timeoutMs: 5_000,
    });

    expect(out.stdout).toBe("hello|0|");
    const dir = out.stderr.trim();
    expect(dir).toContain("leetlog-assessment-");
    expect(existsSync(dir)).toBe(false);
  });

  it("kills the whole process group and throws a ModelRunError on timeout", async () => {
    const started = Date.now();
    await expect(
      runInEmptyDir({ command: "sh", args: ["-c", "sleep 30 & wait"], input: "", timeoutMs: 200 }),
    ).rejects.toThrow(new ModelRunError(FAILURES.timeout));
    expect(Date.now() - started).toBeLessThan(5_000);
  });

  it("throws a ModelRunError when the command does not exist", async () => {
    await expect(
      runInEmptyDir({ command: "no-such-command-xyz", args: [], input: "", timeoutMs: 5_000 }),
    ).rejects.toThrow(ModelRunError);
  });

  it("throws a ModelRunError when the command exits non-zero", async () => {
    await expect(
      runInEmptyDir({ command: "sh", args: ["-c", "exit 3"], input: "", timeoutMs: 5_000 }),
    ).rejects.toThrow(ModelRunError);
  });
});
