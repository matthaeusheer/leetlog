import "server-only";
import { databaseProvider } from "./database";
import { resolveProvider } from "./provider";
import { createTelemetry } from "./seam";

/**
 * Telemetry for server code (route handlers, Server Actions, instrumentation).
 * With `NEXT_PUBLIC_TELEMETRY_PROVIDER=database` it inserts rows with the admin
 * client; the same calls and guarantees as `@/lib/telemetry` otherwise.
 */
const telemetry = createTelemetry(
  resolveProvider(process.env.NEXT_PUBLIC_TELEMETRY_PROVIDER, databaseProvider),
);

export const track = telemetry.track;
export const captureError = telemetry.captureError;
export type { ErrorContext, TelemetryEvent } from "./provider";
