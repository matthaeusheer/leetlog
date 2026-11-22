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

function toError(value: unknown): Error {
  if (value instanceof Error) return value;
  return new Error(typeof value === "string" ? value : "Unknown error");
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
        await provider.track(event, props);
      } catch (error) {
        console.warn("[telemetry] track failed", event, error);
      }
    },
    async captureError(error: unknown, context?: ErrorContext): Promise<void> {
      try {
        await provider.captureError(toError(error), context);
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
