import { afterEach, describe, expect, it, vi } from "vitest";
import { sendRow } from "./browser";
import { createTelemetry } from "./index";
import { consoleProvider, noopProvider, resolveProvider, type TelemetryProvider } from "./provider";
import { rowProvider } from "./row";

function recorder() {
  const track = vi.fn();
  const captureError = vi.fn();
  const provider: TelemetryProvider = { track, captureError };
  return { provider, track, captureError };
}

describe("resolveProvider", () => {
  it("is a no-op when unset, empty or unknown", () => {
    expect(resolveProvider(undefined)).toBe(noopProvider);
    expect(resolveProvider("")).toBe(noopProvider);
    expect(resolveProvider("nonsense")).toBe(noopProvider);
  });

  it("knows the console provider", () => {
    expect(resolveProvider("console")).toBe(consoleProvider);
  });

  it("uses the entry point's own provider for database, and no-op without one", () => {
    const { provider } = recorder();
    expect(resolveProvider("database", provider)).toBe(provider);
    expect(resolveProvider("database")).toBe(noopProvider);
    expect(resolveProvider(undefined, provider)).toBe(noopProvider);
  });
});

describe("track", () => {
  it("passes the event and props to the provider", async () => {
    const { provider, track } = recorder();
    await createTelemetry(provider).track("checkout_started", { plan: "pro" });
    expect(track).toHaveBeenCalledWith("checkout_started", { plan: "pro" });
  });

  it("skips demo sessions", async () => {
    const { provider, track } = recorder();
    await createTelemetry(provider).track("sign_up", undefined, { demo: true });
    expect(track).not.toHaveBeenCalled();
  });

  it("gives up on a provider that never settles", async () => {
    vi.useFakeTimers();
    const warn = vi.spyOn(console, "warn").mockImplementation(() => {});
    const t = createTelemetry({ track: () => new Promise(() => {}), captureError: () => {} });
    const done = t.track("sign_up");
    await vi.advanceTimersByTimeAsync(2000);
    await expect(done).resolves.toBeUndefined();
    warn.mockRestore();
    vi.useRealTimers();
  });

  it("never throws when the provider throws or rejects", async () => {
    const warn = vi.spyOn(console, "warn").mockImplementation(() => {});
    const t = createTelemetry({
      track: () => {
        throw new Error("boom");
      },
      captureError: () => Promise.reject(new Error("nope")),
    });
    await expect(t.track("sign_up")).resolves.toBeUndefined();
    await expect(t.captureError(new Error("x"))).resolves.toBeUndefined();
    warn.mockRestore();
  });
});

describe("captureError", () => {
  it("keeps the message of plain-object errors", async () => {
    const { provider, captureError } = recorder();
    await createTelemetry(provider).captureError({ message: "permission denied", code: "42501" });
    expect(captureError.mock.calls[0][0].message).toBe("permission denied");
  });

  it("passes Errors through with their context", async () => {
    const { provider, captureError } = recorder();
    const err = new Error("bad");
    await createTelemetry(provider).captureError(err, { source: "app", digest: "d1" });
    expect(captureError).toHaveBeenCalledWith(err, { source: "app", digest: "d1" });
  });

  it("wraps non-Error throws in an Error", async () => {
    const { provider, captureError } = recorder();
    await createTelemetry(provider).captureError("a string");
    const [passed] = captureError.mock.calls[0];
    expect(passed).toBeInstanceOf(Error);
    expect(passed.message).toBe("a string");
  });
});

describe("the database provider's rows", () => {
  it("records an event with its props, and null props for events without", async () => {
    const write = vi.fn();
    const t = createTelemetry(rowProvider(write));
    await t.track("login", { method: "google" });
    await t.track("sign_up");
    expect(write.mock.calls).toEqual([
      [{ kind: "event", name: "login", props: { method: "google" } }],
      [{ kind: "event", name: "sign_up", props: null }],
    ]);
  });

  it("records an App error with its context, capped and without emails", async () => {
    const write = vi.fn();
    await createTelemetry(rowProvider(write)).captureError(
      new TypeError(`user a@b.co failed ${"x".repeat(400)}`),
      { source: "server:route", route: "/api/x?secret=1", digest: "123" },
    );
    const [row] = write.mock.calls[0];
    expect(row).toMatchObject({
      kind: "error",
      name: "TypeError",
      source: "server:route",
      route: "/api/x",
      digest: "123",
    });
    expect(row.message).toMatch(/^user \[email\] failed x/);
    expect(row.message).toHaveLength(300);
  });

  it("skips demo sessions before writing anything", async () => {
    const write = vi.fn();
    await createTelemetry(rowProvider(write)).track(
      "login",
      { method: "password" },
      { demo: true },
    );
    expect(write).not.toHaveBeenCalled();
  });
});

describe("sendRow (browser side of the database provider)", () => {
  afterEach(() => vi.unstubAllGlobals());
  const row = { kind: "event", name: "login", props: { method: "password" } } as const;

  it("does nothing on the server", async () => {
    const fetchMock = vi.fn();
    vi.stubGlobal("fetch", fetchMock);
    await sendRow(row);
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it("posts the row as a beacon to /api/telemetry", async () => {
    const sendBeacon = vi.fn(() => true);
    vi.stubGlobal("window", {});
    vi.stubGlobal("navigator", { sendBeacon });
    await sendRow(row);
    expect(sendBeacon).toHaveBeenCalledWith("/api/telemetry", JSON.stringify(row));
  });

  it("falls back to a keepalive fetch without a beacon", async () => {
    const fetchMock = vi.fn(async () => new Response(null, { status: 204 }));
    vi.stubGlobal("window", {});
    vi.stubGlobal("navigator", {});
    vi.stubGlobal("fetch", fetchMock);
    await sendRow(row);
    expect(fetchMock).toHaveBeenCalledWith(
      "/api/telemetry",
      expect.objectContaining({ method: "POST", keepalive: true, body: JSON.stringify(row) }),
    );
  });
});
