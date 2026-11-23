import type { ErrorContext, TelemetryProvider } from "./provider";

/**
 * A row of `public.telemetry_events`, as the `database` provider and the
 * `POST /api/telemetry` route write it. No user ids, emails, IPs or user agents.
 */
export type TelemetryRow =
  | { kind: "event"; name: string; props: Record<string, string | number> | null }
  | {
      kind: "error";
      name: string;
      message: string;
      source: string;
      route: string | null;
      digest: string | null;
    };

/** Column limits, matching the table's checks (migration 20261228000000). */
export const LIMITS = { message: 300, name: 100, source: 100, digest: 100, route: 200 } as const;

const EMAIL = /[^\s@"'<>()]+@[^\s@"'<>()]+\.[^\s@"'<>()]+/g;
const UUID = /\b[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}\b/gi;

const cap = (value: string, max: number) => value.slice(0, max);

/** The route path only: no query string or fragment, which may carry tokens. */
function routeOnly(route: string): string {
  return route.split(/[?#]/, 1)[0];
}

/** An App error row: every field capped, email addresses and uuids removed from the message. */
export function errorRow(
  error: { name?: string; message?: string },
  context: ErrorContext,
): Extract<TelemetryRow, { kind: "error" }> {
  return {
    kind: "error",
    name: cap(error.name || "Error", LIMITS.name),
    message: cap(
      (error.message ?? "").replace(EMAIL, "[email]").replace(UUID, "[id]"),
      LIMITS.message,
    ),
    source: cap(context.source, LIMITS.source),
    route: context.route ? cap(routeOnly(context.route), LIMITS.route) : null,
    digest: context.digest ? cap(context.digest, LIMITS.digest) : null,
  };
}

/** A provider that turns every call into a row and hands it to `write`. */
export function rowProvider(write: (row: TelemetryRow) => void | Promise<void>): TelemetryProvider {
  return {
    track(event, props) {
      return write({
        kind: "event",
        name: event,
        props: (props as Record<string, string | number> | undefined) ?? null,
      });
    },
    captureError(error, context) {
      return write(errorRow(error, context ?? { source: "unknown" }));
    },
  };
}
