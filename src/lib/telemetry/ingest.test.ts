import { describe, expect, it } from "vitest";
import { allowedOrigin, parseTelemetryBody, readLimited } from "./ingest";

const body = (value: unknown) => JSON.stringify(value);

/** The App error row a body parses to (fails the test otherwise). */
function errorRowOf(raw: string) {
  const parsed = parseTelemetryBody(raw);
  if (!parsed.ok || parsed.row.kind !== "error") throw new Error(`not an App error: ${raw}`);
  return parsed.row;
}

describe("parseTelemetryBody: events", () => {
  it("accepts a Web Vital with a known name, numeric value and rating", () => {
    expect(
      parseTelemetryBody(
        body({
          kind: "event",
          name: "web_vital",
          props: { name: "LCP", value: 812.4, rating: "good" },
        }),
      ),
    ).toEqual({
      ok: true,
      row: {
        kind: "event",
        name: "web_vital",
        props: { name: "LCP", value: 812.4, rating: "good" },
      },
    });
  });

  it("accepts a password Login", () => {
    expect(
      parseTelemetryBody(body({ kind: "event", name: "login", props: { method: "password" } })),
    ).toEqual({ ok: true, row: { kind: "event", name: "login", props: { method: "password" } } });
  });

  it("drops props it does not know", () => {
    const parsed = parseTelemetryBody(
      body({ kind: "event", name: "login", props: { method: "password", email: "a@b.c" } }),
    );
    expect(parsed).toEqual({
      ok: true,
      row: { kind: "event", name: "login", props: { method: "password" } },
    });
  });

  it.each([
    ["an unknown event", { kind: "event", name: "page_view", props: {} }],
    ["a server-only event", { kind: "event", name: "plan_upgraded", props: { plan: "pro" } }],
    ["a Login the server records", { kind: "event", name: "login", props: { method: "google" } }],
    [
      "an unknown Web Vital",
      { kind: "event", name: "web_vital", props: { name: "FID", value: 1 } },
    ],
    [
      "a non-numeric value",
      { kind: "event", name: "web_vital", props: { name: "LCP", value: "1" } },
    ],
    [
      "an infinite value",
      { kind: "event", name: "web_vital", props: { name: "CLS", value: Number.MAX_VALUE * 10 } },
    ],
    [
      "an unknown rating",
      { kind: "event", name: "web_vital", props: { name: "LCP", value: 1, rating: "meh" } },
    ],
    ["an unknown kind", { kind: "metric", name: "login" }],
    ["a non-object", ["login"]],
  ])("rejects %s", (_label, value) => {
    expect(parseTelemetryBody(body(value)).ok).toBe(false);
  });
});

describe("parseTelemetryBody: App errors", () => {
  it("accepts an App error and caps every field", () => {
    const row = errorRowOf(
      body({
        kind: "error",
        name: "TypeError",
        message: "x".repeat(400),
        source: "app-shell",
        digest: "d".repeat(150),
      }),
    );
    expect(row).toMatchObject({ kind: "error", name: "TypeError", source: "app-shell" });
    expect(row.message).toHaveLength(300);
    expect(row.digest).toHaveLength(100);
    expect(row.route).toBeNull();
  });

  it("removes email addresses from the message", () => {
    const row = errorRowOf(
      body({
        kind: "error",
        name: "Error",
        message: "no user ada@example.com here",
        source: "app",
      }),
    );
    expect(row.message).toBe("no user [email] here");
  });

  it("stores no route from the browser (page paths may carry ids)", () => {
    const row = errorRowOf(
      body({ kind: "error", name: "Error", message: "m", source: "app", route: "/problems/42" }),
    );
    expect(row.route).toBeNull();
  });

  it("replaces uuids in the message", () => {
    const row = errorRowOf(
      body({
        kind: "error",
        name: "Error",
        message: "row 0b5c6a1e-2f3d-4c5b-8a9e-1234567890ab missing",
        source: "app",
      }),
    );
    expect(row.message).toBe("row [id] missing");
  });

  it("rejects an error without a source or with a non-string message", () => {
    expect(parseTelemetryBody(body({ kind: "error", name: "Error", message: "m" })).ok).toBe(false);
    expect(
      parseTelemetryBody(body({ kind: "error", name: "Error", message: 1, source: "app" })).ok,
    ).toBe(false);
  });
});

describe("parseTelemetryBody: the body", () => {
  it("rejects bodies over 2 KB", () => {
    const big = body({ kind: "error", name: "Error", message: "x".repeat(3000), source: "app" });
    expect(parseTelemetryBody(big)).toEqual({ ok: false, reason: "too large" });
  });

  it("rejects text that is not JSON", () => {
    expect(parseTelemetryBody("{not json").ok).toBe(false);
  });
});

describe("readLimited", () => {
  const stream = (...parts: string[]) =>
    new ReadableStream<Uint8Array>({
      start(controller) {
        for (const part of parts) controller.enqueue(new TextEncoder().encode(part));
        controller.close();
      },
    });

  it("reads a body within the limit", async () => {
    expect(await readLimited(stream("ab", "cd"), 4)).toBe("abcd");
    expect(await readLimited(null, 4)).toBe("");
  });

  it("stops at the limit without reading the rest", async () => {
    expect(await readLimited(stream("ab", "cde", "f".repeat(10_000)), 4)).toBeNull();
  });
});

describe("allowedOrigin", () => {
  const request = "https://leetlog-test.vercel.app/api/telemetry";

  it("accepts the site's own origin", () => {
    expect(
      allowedOrigin("https://leetlog.dev", {
        requestUrl: request,
        siteUrl: "https://leetlog.dev",
        production: true,
      }),
    ).toBe(true);
  });

  it("rejects other origins and a missing Origin header", () => {
    const env = { requestUrl: request, siteUrl: "https://leetlog.dev", production: true };
    expect(allowedOrigin("https://evil.example", env)).toBe(false);
    expect(allowedOrigin(null, env)).toBe(false);
    expect(allowedOrigin("null", env)).toBe(false);
  });

  it("accepts the request's own origin outside production only", () => {
    const origin = "https://leetlog-test.vercel.app";
    expect(allowedOrigin(origin, { requestUrl: request, production: false })).toBe(true);
    expect(allowedOrigin(origin, { requestUrl: request, production: true })).toBe(false);
  });
});
