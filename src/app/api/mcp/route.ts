import { WebStandardStreamableHTTPServerTransport } from "@modelcontextprotocol/sdk/server/webStandardStreamableHttp.js";
import { authenticate, bearerToken } from "@/lib/mcp/auth";
import { bearerChallenge, publicOrigin } from "@/lib/mcp/oauth";
import { createMcpServer } from "@/lib/mcp/server";

export const dynamic = "force-dynamic";
export const maxDuration = 60;

/**
 * The MCP server for Agents (ADR 0019, docs/concepts/mcp.md): stateless Streamable HTTP, one
 * server per request, acting as the token's user.
 */
export async function POST(request: Request) {
  const ctx = await authenticate(request.headers);
  if (!ctx) {
    const origin = publicOrigin(request.url, request.headers);
    const challenge = bearerChallenge(
      origin,
      bearerToken(request.headers) ? "invalid_token" : undefined,
    );
    return Response.json(
      { error: "unauthorized" },
      { status: 401, headers: { "www-authenticate": challenge } },
    );
  }
  const server = createMcpServer(ctx);
  const transport = new WebStandardStreamableHTTPServerTransport({
    sessionIdGenerator: undefined,
    enableJsonResponse: true,
  });
  await server.connect(transport);
  try {
    return await transport.handleRequest(request);
  } finally {
    // Stateless: nothing outlives the request.
    void server.close();
  }
}

/** No server-sent stream or session to end: stateless. */
function notAllowed() {
  return new Response(null, { status: 405, headers: { allow: "POST" } });
}

export { notAllowed as DELETE, notAllowed as GET };
