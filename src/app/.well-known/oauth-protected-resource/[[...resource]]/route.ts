import { protectedResourceMetadata, publicOrigin } from "@/lib/mcp/oauth";

/**
 * RFC 9728 metadata of the MCP endpoint, at the root and at `/api/mcp` appended (clients try
 * both). Public: it names only our own URLs.
 */
export function GET(request: Request) {
  const origin = publicOrigin(request.url, request.headers);
  return Response.json(protectedResourceMetadata(origin), {
    headers: { "access-control-allow-origin": "*", "cache-control": "public, max-age=300" },
  });
}
