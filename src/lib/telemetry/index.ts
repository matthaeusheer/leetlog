import {
  type ErrorContext,
  resolveProvider,
  type TelemetryEvent,
  type TelemetryEvents,
  type TelemetryProvider,
} from "./provider";

export type TrackOptions = {
  /** Demo sessions are not reported. */
  demo?: boolean;
};

/** Plain-object errors (e.g. Supabase's PostgrestError) keep their message. */
function toError(value: unknown): Error {
  if (value instanceof Error) return value;
  if (typeof value === "string") return new Error(value);
  if (typeof value === "object" && value !== null && "message" in value) {
    return new Error(String(value.message), { cause: value });
  }
  return new Error("Unknown error", { cause: value });
}

/** A hung vendor call must not hold a response: give up after this long. */
const PROVIDER_TIMEOUT_MS = 1500;

async function settle(call: () => void | Promise<void>): Promise<void> {
  let timer: ReturnType<typeof setTimeout> | undefined;
  const timeout = new Promise<never>((_, reject) => {
    timer = setTimeout(() => reject(new Error("provider timed out")), PROVIDER_TIMEOUT_MS);
  });
  try {
    await Promise.race([Promise.resolve().then(call), timeout]);
  } finally {
    clearTimeout(timer);
  }
}

/**
 * Wraps a provider so telemetry can never break a request: calls are async,
 * never reject, and a failing vendor only produces a console warning.
 * Server callers should `await` (a serverless function may freeze otherwise).
 */
export function createTelemetry(provider: TelemetryProvider) {
  return {
    async track<E extends TelemetryEvent>(
      event: E,
      ...[props, options]: TelemetryEvents[E] extends undefined
        ? [props?: undefined, options?: TrackOptions]
        : [props: TelemetryEvents[E], options?: TrackOptions]
    ): Promise<void> {
      if (options?.demo) return;
      try {
        await settle(() => provider.track(event, props));
      } catch (error) {
        console.warn("[telemetry] track failed", event, error);
      }
    },
    async captureError(error: unknown, context?: ErrorContext): Promise<void> {
      try {
        await settle(() => provider.captureError(toError(error), context));
      } catch (failure) {
        console.warn("[telemetry] captureError failed", failure);
      }
    },
  };
}

const telemetry = createTelemetry(resolveProvider(process.env.NEXT_PUBLIC_TELEMETRY_PROVIDER));

export const track = telemetry.track;
export const captureError = telemetry.captureError;
export type { ErrorContext, TelemetryEvent } from "./provider";
