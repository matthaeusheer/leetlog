import "server-only";
import { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import type { McpContext } from "./tools/context";
import { registerDiscoverTools } from "./tools/discover";
import { registerReadTools } from "./tools/read";
import { registerWriteTools } from "./tools/write";

/** What an Agent should know before its first tool call: LeetLog's words and its few rules. */
export const INSTRUCTIONS = `LeetLog is the user's personal log of LeetCode practice and the knowledge it produced.

- Problem: one LeetCode problem in the log; it has Attempts (date, minutes, outcome, reflection, redo date). An Attempt has Submissions: the code the user submitted on LeetCode or NeetCode that sitting, with verdict and failing test (read only; get_attempt).
- Template: a reusable solution skeleton (signals, data structures, complexity, variations, pitfalls, code examples).
- Pattern: a rule of thumb (rule, why, example, trap).
- Topic: the user's categories. Links connect any two items, without direction.

Working rules:
- Read before you change: get_template / get_pattern return a \`version\`; updates need it and fail if the item changed since. Read again and retry then.
- Updates replace only the fields you send. To extend a field (e.g. a new variation learned from a Problem), send the old text with your addition.
- Fields are Markdown. Code goes in code examples (add_code_example), not in the text.
- Discuss a change with the user before you make it; deletes cannot be undone.
- To find connections: find_gaps, then suggest_links on an item; link what you and the user agree on.`;

/** One MCP server per request, acting for the request's user (stateless; ADR 0019). */
export function createMcpServer(ctx: McpContext): McpServer {
  const server = new McpServer(
    { name: "leetlog", title: "LeetLog", version: "1.0.0" },
    { instructions: INSTRUCTIONS },
  );
  registerReadTools(server, ctx);
  registerWriteTools(server, ctx);
  registerDiscoverTools(server, ctx);
  return server;
}
