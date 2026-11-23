import { beaconProvider } from "./browser";
import { resolveProvider } from "./provider";
import { createTelemetry } from "./seam";

/**
 * Telemetry for client components (and shared code). Server code imports
 * `@/lib/telemetry/server` instead, whose `database` provider writes rows.
 */
const telemetry = createTelemetry(
  resolveProvider(process.env.NEXT_PUBLIC_TELEMETRY_PROVIDER, beaconProvider),
);

export const track = telemetry.track;
export const captureError = telemetry.captureError;
export type { ErrorContext, TelemetryEvent } from "./provider";
export { createTelemetry, type TrackOptions } from "./seam";
