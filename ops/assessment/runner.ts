// The model runner: Claude Code headless on the VM user's subscription (ADR 0023). No tools, no
// MCP servers, an empty working directory, the input on stdin, a hard timeout.
import { spawn } from "node:child_process";
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import {
  FAILURES,
  MODEL_TIMEOUT_MINUTES,
  type ModelInput,
  ModelRunError,
  type ModelRunner,
} from "./pipeline";

export const MODEL_TIMEOUT_MS = MODEL_TIMEOUT_MINUTES * 60 * 1000;
const MAX_OUTPUT_BYTES = 4 * 1024 * 1024;

/** `claude`'s arguments; `--tools ""` and `--strict-mcp-config` keep it from acting at all. */
export function claudeArgs({
  promptFile,
  schema,
  model,
}: {
  promptFile: string;
  schema: Record<string, unknown>;
  model?: string;
}): string[] {
  return [
    "-p",
    "--tools",
    "",
    // Without it, the user's MCP servers are started (and the run can hang on one).
    "--strict-mcp-config",
    // Reflections are not kept in ~/.claude after the run.
    "--no-session-persistence",
    "--system-prompt-file",
    promptFile,
    "--json-schema",
    JSON.stringify(schema),
    "--output-format",
    "json",
    ...(model ? ["--model", model] : []),
  ];
}

/** The structured output of `claude --output-format json` and the model that wrote most of it. */
export function parseClaudeOutput(stdout: string): { output: unknown; model: string } {
  let result: {
    is_error?: boolean;
    structured_output?: unknown;
    modelUsage?: Record<string, { outputTokens?: number }>;
  };
  try {
    result = JSON.parse(stdout);
  } catch {
    throw new ModelRunError(FAILURES.failed);
  }
  if (result.is_error || result.structured_output === undefined) {
    throw new ModelRunError(FAILURES.invalid);
  }
  const usage = Object.entries(result.modelUsage ?? {});
  usage.sort(([, a], [, b]) => (b.outputTokens ?? 0) - (a.outputTokens ?? 0));
  return { output: result.structured_output, model: usage[0]?.[0] ?? "unknown" };
}

/** The worker's environment without its own settings (database URLs), for the model's process. */
export function modelEnv(
  env: Record<string, string | undefined>,
): Record<string, string | undefined> {
  return Object.fromEntries(Object.entries(env).filter(([key]) => !key.startsWith("ASSESSMENT_")));
}

/**
 * Runs `command` in a new empty temporary directory (deleted afterwards) with `input` on stdin.
 * On timeout its whole process group is killed. Throws a ModelRunError when it times out or
 * exits non-zero; its stderr is never surfaced (it may quote the input).
 */
export function runInEmptyDir({
  command,
  args,
  input,
  timeoutMs,
  env = process.env,
}: {
  command: string;
  args: string[];
  input: string;
  timeoutMs: number;
  env?: Record<string, string | undefined>;
}): Promise<{ stdout: string; stderr: string }> {
  const dir = mkdtempSync(join(tmpdir(), "leetlog-assessment-"));
  return new Promise<{ stdout: string; stderr: string }>((resolve, reject) => {
    const child = spawn(command, args, {
      cwd: dir,
      env: env as NodeJS.ProcessEnv,
      detached: true,
      stdio: ["pipe", "pipe", "pipe"],
    });
    const stdout: Buffer[] = [];
    const stderr: Buffer[] = [];
    let size = 0;
    let failure: ModelRunError | null = null;
    const killGroup = () => {
      try {
        if (child.pid) process.kill(-child.pid, "SIGKILL");
      } catch {
        // Already gone.
      }
    };
    const timer = setTimeout(() => {
      failure ??= new ModelRunError(FAILURES.timeout);
      killGroup();
    }, timeoutMs);
    const collect = (into: Buffer[]) => (chunk: Buffer) => {
      size += chunk.length;
      if (size > MAX_OUTPUT_BYTES) {
        failure ??= new ModelRunError(FAILURES.failed);
        killGroup();
        return;
      }
      into.push(chunk);
    };
    child.stdout.on("data", collect(stdout));
    child.stderr.on("data", collect(stderr));
    child.stdin.on("error", () => {}); // a child that exits without reading stdin
    child.on("error", () => {
      // Not started (e.g. no such command): there may be no "close" to wait for.
      clearTimeout(timer);
      reject(new ModelRunError(FAILURES.failed));
    });
    child.on("close", (code) => {
      clearTimeout(timer);
      if (!failure && code !== 0) failure = new ModelRunError(FAILURES.failed);
      if (failure) reject(failure);
      else
        resolve({
          stdout: Buffer.concat(stdout).toString("utf8"),
          stderr: Buffer.concat(stderr).toString("utf8"),
        });
    });
    child.stdin.end(input);
  }).finally(() => rmSync(dir, { recursive: true, force: true }));
}

/** The real model runner: `claude` (or `command`) as configured. */
export function claudeRunner({
  command = "claude",
  promptFile,
  schema,
  model,
  timeoutMs = MODEL_TIMEOUT_MS,
}: {
  command?: string;
  promptFile: string;
  schema: Record<string, unknown>;
  model?: string;
  timeoutMs?: number;
}): ModelRunner {
  return async (input: ModelInput) => {
    const { stdout } = await runInEmptyDir({
      command,
      args: claudeArgs({ promptFile, schema, model }),
      input: JSON.stringify(input),
      timeoutMs,
      env: modelEnv(process.env),
    });
    return parseClaudeOutput(stdout);
  };
}
