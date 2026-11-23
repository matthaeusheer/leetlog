import { rowProvider, type TelemetryRow } from "./row";

/** Where the browser side of the `database` provider posts its rows. */
export const TELEMETRY_ENDPOINT = "/api/telemetry";

/**
 * Sends one row to `POST /api/telemetry` without holding the page: a beacon
 * where the browser has one (it survives navigation, e.g. right after a
 * sign-in), else a keepalive fetch. Does nothing on the server, and the
 * caller's seam swallows any failure.
 */
export function sendRow(row: TelemetryRow): void | Promise<void> {
  if (typeof window === "undefined") return;
  const body = JSON.stringify(row);
  if (typeof navigator !== "undefined" && typeof navigator.sendBeacon === "function") {
    // A string goes as text/plain: a simple request, no CORS preflight.
    if (navigator.sendBeacon(TELEMETRY_ENDPOINT, body)) return;
  }
  return fetch(TELEMETRY_ENDPOINT, {
    method: "POST",
    body,
    keepalive: true,
    // Same-origin cookies go along only so the route can drop demo sessions; none is stored.
    credentials: "same-origin",
    headers: { "content-type": "application/json" },
  }).then(() => undefined);
}

/** The browser's `database` provider. */
export const beaconProvider = rowProvider(sendRow);
