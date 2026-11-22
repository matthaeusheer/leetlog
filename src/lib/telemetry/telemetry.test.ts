import { describe, expect, it, vi } from "vitest";
import { createTelemetry } from "./index";
import { consoleProvider, noopProvider, resolveProvider, type TelemetryProvider } from "./provider";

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
