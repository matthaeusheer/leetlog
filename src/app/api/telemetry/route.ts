import { after } from "next/server";
import { DEMO_COOKIE } from "@/lib/demo/config";
import { insertRow } from "@/lib/telemetry/database";
import {
  allowedOrigin,
  MAX_BODY_BYTES,
  parseTelemetryBody,
  readLimited,
} from "@/lib/telemetry/ingest";

/**
 * The browser side of the `database` telemetry provider posts here (a beacon or
 * a keepalive fetch). The body is untrusted: `parseTelemetryBody` accepts only
 * known shapes and caps every string. Nothing about the caller is stored (no
 * cookies, ids, IP or user agent). The insert runs after the response, so the
 * answer is always immediate: 204, or 403 for another origin.
 */
export async function POST(request: Request) {
  if (process.env.NEXT_PUBLIC_TELEMETRY_PROVIDER !== "database") return empty(204);
  const ok = allowedOrigin(request.headers.get("origin"), {
    requestUrl: request.url,
    siteUrl: process.env.NEXT_PUBLIC_SITE_URL,
    production: process.env.VERCEL_ENV === "production",
  });
  if (!ok) return empty(403);

  // Demo sessions are not reported (P-09). The cookie is only checked, never stored.
  if (isDemo(request)) return empty(204);

  // A beacon declares its length; refuse a big body before reading it, and never read past the cap.
  if (Number(request.headers.get("content-length") ?? 0) > MAX_BODY_BYTES) return empty(204);
  const raw = await readLimited(request.body, MAX_BODY_BYTES);
  const parsed = raw === null ? null : parseTelemetryBody(raw);
  if (parsed?.ok) {
    after(async () => {
      try {
        await insertRow(parsed.row);
      } catch (error) {
        console.warn("[telemetry] insert failed", error);
      }
    });
  }
  return empty(204);
}

function isDemo(request: Request): boolean {
  const cookies = request.headers.get("cookie") ?? "";
  return cookies.split(/;\s*/).some((pair) => pair.startsWith(`${DEMO_COOKIE}=`));
}

const empty = (status: number) => new Response(null, { status });
