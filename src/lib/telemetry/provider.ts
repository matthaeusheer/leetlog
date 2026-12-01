/**
 * The telemetry seam: everything LeetLog reports goes through this interface.
 *
 * To plug in a vendor (Sentry, PostHog, Plausible ...): write an adapter that
 * implements `TelemetryProvider`, add a `case` to `resolveProvider` below, and
 * set `NEXT_PUBLIC_TELEMETRY_PROVIDER` to its name. No call site changes.
 *
 * Two entry points: `@/lib/telemetry` for client components and
 * `@/lib/telemetry/server` for server code. They differ only in the `database`
 * provider: the browser posts to `POST /api/telemetry`, the server inserts
 * with the secret key (which must never reach a client bundle).
 * Keep event props free of personal data (no emails, ids or free text).
 */

export type TelemetryEvents = {
  sign_up: undefined;
  /** A real sign-in: Google, Email code, the dev sign-in form, or "View as persona". */
  login: { method: "google" | "email" | "password" | "persona" };
  checkout_started: { plan: "pro" | "lifetime" };
  plan_upgraded: { plan: "pro" | "lifetime" };
  web_vital: { name: string; value: number; rating?: string };
};
export type TelemetryEvent = keyof TelemetryEvents;

export type ErrorContext = {
  /** Where the error was caught, e.g. "app", "app-shell", "global", "server". */
  source: string;
  /** Next.js error digest: joins the client report with the server log. */
  digest?: string;
  /** Route path for server-side errors. No query string, no headers. */
  route?: string;
};

export interface TelemetryProvider {
  track(event: TelemetryEvent, props?: unknown): void | Promise<void>;
  captureError(error: Error, context?: ErrorContext): void | Promise<void>;
}

/** Default: sends nothing, logs nothing. */
export const noopProvider: TelemetryProvider = {
  track() {},
  captureError() {},
};

/** `NEXT_PUBLIC_TELEMETRY_PROVIDER=console`: prints to the console, to check the wiring. */
export const consoleProvider: TelemetryProvider = {
  track(event, props) {
    console.info("[telemetry] track", event, props ?? "");
  },
  captureError(error, context) {
    console.error("[telemetry] error", error, context ?? "");
  },
};

/**
 * Maps the env value to a provider. Unset or unknown means no-op, never an error.
 * `database` is the entry point's own provider (browser: beacon, server: insert).
 */
export function resolveProvider(
  name: string | undefined,
  database: TelemetryProvider = noopProvider,
): TelemetryProvider {
  switch (name) {
    case "console":
      return consoleProvider;
    case "database":
      return database;
    // case "sentry": return sentryProvider;
    default:
      return noopProvider;
  }
}
