import { randomUUID } from "node:crypto";
import { Client } from "@modelcontextprotocol/sdk/client/index.js";
import { InMemoryTransport } from "@modelcontextprotocol/sdk/inMemory.js";
import { describe, expect, it, vi } from "vitest";
import type { ServerClient } from "@/lib/supabase/server";
import { createUser, type TestUser } from "./helpers";

vi.mock("server-only", () => ({}));

const { createMcpServer } = await import("@/lib/mcp/server");

/** An Agent connected to the MCP server as this user. */
async function agentOf(user: TestUser) {
  const server = createMcpServer({
    supabase: user.client as unknown as ServerClient,
    userId: user.id,
  });
  const [clientSide, serverSide] = InMemoryTransport.createLinkedPair();
  await server.connect(serverSide);
  const client = new Client({ name: "test-agent", version: "1.0.0" });
  await client.connect(clientSide);
  return async (name: string, args: Record<string, unknown>) => {
    const result = (await client.callTool({ name, arguments: args })) as {
      isError?: boolean;
      content: { type: string; text: string }[];
    };
    const text = result.content[0]?.text ?? "";
    return result.isError ? { error: text } : { data: JSON.parse(text) };
  };
}

async function problemWithAttempt(user: TestUser) {
  const { data: problem, error } = await user.client
    .from("problems")
    .insert({ name: `Two Sum ${randomUUID()}` })
    .select("id, name")
    .single();
  if (error || !problem) throw error;
  const { data: attempt, error: attemptError } = await user.client
    .from("attempts")
    .insert({ problem_id: problem.id, attempted_on: "2026-12-05", reflection: "Off by one." })
    .select("id")
    .single();
  if (attemptError || !attempt) throw attemptError;
  return { problem, attemptId: attempt.id };
}

const wrongAnswer = (attemptId: string) => ({
  id: randomUUID(),
  attempt_id: attemptId,
  submitted_at: "2026-12-05T10:00:00+00:00",
  site: "leetcode",
  status: "wrong_answer",
  language: "python3",
  code: "class Solution:\n    def twoSum(self): return []",
  passed_tests: 41,
  total_tests: 62,
  failed_input: "[3,3]\n6",
  actual_output: "[]",
  expected_output: "[0,1]",
});

const accepted = (attemptId: string) => ({
  id: randomUUID(),
  attempt_id: attemptId,
  submitted_at: "2026-12-05T10:20:00+00:00",
  site: "leetcode",
  status: "accepted",
  language: "python3",
  code: "class Solution:\n    def twoSum(self): return [0, 1]",
  passed_tests: 62,
  total_tests: 62,
  runtime_ms: 4,
  memory_kb: 17_000,
});

/** Inserted out of order, so the tools must sort them by time. */
async function submit(user: TestUser, attemptId: string) {
  const first = wrongAnswer(attemptId);
  const second = accepted(attemptId);
  const { error } = await user.client.from("submissions").insert([second, first]);
  if (error) throw error;
  return { first, second };
}

describe("MCP: Submissions", () => {
  it("get_problem lists each Attempt's Submissions in time order, without code", async () => {
    const user = await createUser();
    const { problem, attemptId } = await problemWithAttempt(user);
    const { first, second } = await submit(user, attemptId);
    const call = await agentOf(user);

    const { data } = await call("get_problem", { id: problem.id });

    expect(data.attempts).toHaveLength(1);
    expect(data.attempts[0].submissions).toEqual([
      {
        id: first.id,
        submitted_at: first.submitted_at,
        status: "wrong_answer",
        language: "python3",
        passed_tests: 41,
        total_tests: 62,
        runtime_ms: null,
      },
      {
        id: second.id,
        submitted_at: second.submitted_at,
        status: "accepted",
        language: "python3",
        passed_tests: 62,
        total_tests: 62,
        runtime_ms: 4,
      },
    ]);
  });

  it("get_problem gives an Attempt without Submissions an empty list", async () => {
    const user = await createUser();
    const { problem } = await problemWithAttempt(user);
    const call = await agentOf(user);

    const { data } = await call("get_problem", { id: problem.id });

    expect(data.attempts[0].submissions).toEqual([]);
  });

  it("get_attempt returns the Attempt, its Problem and every Submission in full, in time order", async () => {
    const user = await createUser();
    const { problem, attemptId } = await problemWithAttempt(user);
    const { first, second } = await submit(user, attemptId);
    const call = await agentOf(user);

    const { data } = await call("get_attempt", { id: attemptId });

    expect(data).toMatchObject({
      id: attemptId,
      problem: { id: problem.id, name: problem.name },
      attempted_on: "2026-12-05",
      reflection: "Off by one.",
    });
    expect(data.submissions).toHaveLength(2);
    expect(data.submissions[0]).toMatchObject({
      id: first.id,
      status: "wrong_answer",
      code: first.code,
      passed_tests: 41,
      total_tests: 62,
      failed_input: "[3,3]\n6",
      actual_output: "[]",
      expected_output: "[0,1]",
      error_message: null,
    });
    expect(data.submissions[1]).toMatchObject({
      id: second.id,
      status: "accepted",
      code: second.code,
      runtime_ms: 4,
      memory_kb: 17_000,
    });
  });

  it("get_attempt reads another user's Attempt, or an unknown id, as not found", async () => {
    const owner = await createUser();
    const stranger = await createUser();
    const { attemptId } = await problemWithAttempt(owner);
    await submit(owner, attemptId);
    const call = await agentOf(stranger);

    expect(await call("get_attempt", { id: attemptId })).toEqual({
      error: "No Attempt with that id.",
    });
    expect(await call("get_attempt", { id: randomUUID() })).toEqual({
      error: "No Attempt with that id.",
    });
  });
});
