import { errorRow, type TelemetryRow } from "./row";

/**
 * Pure request checks for `POST /api/telemetry`, which the browser side of the
 * `database` provider posts to. The body is untrusted: only events the browser
 * sends (Web Vitals, the password Login) and App error shapes are accepted, with
 * known props only and every string capped. Server-side events (sign_up,
 * checkout_started, plan_upgraded, Google and persona Logins) are written by the
 * server directly, so the route refuses them and nobody can forge them here.
 */

/** Largest body the route reads, in bytes. */
export const MAX_BODY_BYTES = 2048;

export type ParseResult = { ok: true; row: TelemetryRow } | { ok: false; reason: string };

const WEB_VITALS = ["LCP", "INP", "CLS", "FCP", "TTFB"];
const RATINGS = ["good", "needs-improvement", "poor"];
const BROWSER_LOGIN_METHODS = ["password"];

type Json = Record<string, unknown>;
const isObject = (value: unknown): value is Json =>
  typeof value === "object" && value !== null && !Array.isArray(value);
const reject = (reason: string): ParseResult => ({ ok: false, reason });

function parseEvent(name: unknown, props: unknown): ParseResult {
  if (!isObject(props)) return reject("props");
  switch (name) {
    case "web_vital": {
      const { name: vital, value, rating } = props;
      if (typeof vital !== "string" || !WEB_VITALS.includes(vital)) return reject("vital name");
      if (typeof value !== "number" || !Number.isFinite(value)) return reject("vital value");
      if (rating !== undefined && (typeof rating !== "string" || !RATINGS.includes(rating))) {
        return reject("vital rating");
      }
      const kept: Record<string, string | number> = { name: vital, value };
      if (rating !== undefined) kept.rating = rating;
      return { ok: true, row: { kind: "event", name, props: kept } };
    }
    case "login": {
      const { method } = props;
      if (typeof method !== "string" || !BROWSER_LOGIN_METHODS.includes(method)) {
        return reject("login method");
      }
      return { ok: true, row: { kind: "event", name, props: { method } } };
    }
    default:
      return reject("unknown event");
  }
}

function parseError(body: Json): ParseResult {
  // No route from the browser: a page path may carry ids (/problems/<id>), and the boundaries
  // have no route pattern. Server errors record theirs through the server entry point.
  const { name, message, source, digest } = body;
  if (typeof message !== "string") return reject("message");
  if (typeof source !== "string" || source === "") return reject("source");
  if (name !== undefined && typeof name !== "string") return reject("name");
  if (digest !== undefined && typeof digest !== "string") return reject("digest");
  return { ok: true, row: errorRow({ name, message }, { source, digest }) };
}

/**
 * Reads at most `max` bytes of a request body; null when it is longer (also without a
 * Content-Length header, e.g. chunked), so an oversized body is never read in full.
 */
export async function readLimited(body: ReadableStream<Uint8Array> | null, max: number) {
  if (!body) return "";
  const reader = body.getReader();
  const chunks: Uint8Array[] = [];
  let size = 0;
  for (;;) {
    const { done, value } = await reader.read();
    if (done) break;
    size += value.byteLength;
    if (size > max) {
      await reader.cancel().catch(() => {});
      return null;
    }
    chunks.push(value);
  }
  const all = new Uint8Array(size);
  let offset = 0;
  for (const chunk of chunks) {
    all.set(chunk, offset);
    offset += chunk.byteLength;
  }
  return new TextDecoder().decode(all);
}

/** Turns an untrusted request body into a row, or a rejection. */
export function parseTelemetryBody(raw: string): ParseResult {
  if (new TextEncoder().encode(raw).length > MAX_BODY_BYTES) return reject("too large");
  let body: unknown;
  try {
    body = JSON.parse(raw);
  } catch {
    return reject("not json");
  }
  if (!isObject(body)) return reject("not an object");
  if (body.kind === "event") return parseEvent(body.name, body.props);
  if (body.kind === "error") return parseError(body);
  return reject("kind");
}

/**
 * Only the site itself may post: the Origin must be `siteUrl`'s origin, or,
 * outside production (Vercel previews, local), the request's own origin.
 */
export function allowedOrigin(
  origin: string | null,
  env: { requestUrl: string; siteUrl?: string; production: boolean },
): boolean {
  if (!origin || origin === "null") return false;
  if (env.siteUrl && origin === new URL(env.siteUrl).origin) return true;
  return !env.production && origin === new URL(env.requestUrl).origin;
}
