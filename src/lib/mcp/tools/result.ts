import type { CallToolResult } from "@modelcontextprotocol/sdk/types.js";
import { isLimitError, LIMIT_ERROR } from "@/lib/billing/limit";
import { friendlyDbError } from "@/lib/limits";

/** A tool's answer: the data as JSON text, which every client reads. */
export function ok(data: unknown): CallToolResult {
  return { content: [{ type: "text", text: JSON.stringify(data, null, 2) }] };
}

/** A refusal the Agent can act on (not a protocol error). */
export function fail(message: string): CallToolResult {
  return { isError: true, content: [{ type: "text", text: message }] };
}

/** A database error in words an Agent can pass on. */
export function dbFail(
  error: { message: string; code?: string; hint?: string | null },
  duplicate = "Something with that name already exists.",
): CallToolResult {
  if (isLimitError(error)) {
    return fail(
      `${LIMIT_ERROR}: the Free plan allows 20 Problems. Upgrade on the Account page to add more.`,
    );
  }
  if (error.code === "23505") return fail(duplicate);
  if (error.code === "PGRST116") return fail("Not found.");
  return fail(friendlyDbError(error));
}
