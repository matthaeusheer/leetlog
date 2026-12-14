/**
 * Pure rules of `pnpm demo:serve` (see scripts/demo-serve.ts): a production build for reviewing
 * locally, with the test persona buttons. Everything that keeps those buttons off a real
 * deployment is decided here, so it is unit tested. Messages name variables, never values.
 */
import { parseArgs } from "node:util";

type Env = Record<string, string | undefined>;

/** Its own build output, so it never touches the one `next dev` and `next build` use. */
export const DEMO_DIST_DIR = ".next-demo";

/** The only value `next.config.ts` accepts in `LEETLOG_DIST_DIR`. */
export const DEMO_DIST_ENV = "LEETLOG_DIST_DIR";

/**
 * Idle connections stay open longer than a browser keeps them (Chrome: 5 minutes), so the
 * browser is the side that closes. A port forward that loses the server's close leaves the
 * browser waiting forever on a dead connection (docs/specs/initial-load.md).
 */
export const KEEP_ALIVE_MS = 10 * 60 * 1000;

const LOOPBACK = /^(localhost|127(\.\d+){3}|\[::1\])$/;

/** A Tailscale address (100.64.0.0/10): reachable only from the owner's own devices. */
const TAILNET = /^100\.(6[4-9]|[7-9]\d|1[01]\d|12[0-7])\.\d{1,3}\.\d{1,3}$/;

export type DemoOptions = { port: string; host: string; build: boolean; tailnet: string | null };

/**
 * `--tailnet <ip>`: serve for review from another device on the tailnet. The server listens on
 * that address, and the browser reaches the local Supabase stack there too (see `demoEnv`),
 * since `127.0.0.1` in a phone's or laptop's browser is that device, not this machine.
 */
export function demoOptions(argv: string[]): DemoOptions {
  const { values } = parseArgs({
    args: argv,
    options: {
      port: { type: "string", default: "3000" },
      host: { type: "string" },
      tailnet: { type: "string" },
      "no-build": { type: "boolean", default: false },
    },
  });
  if (!/^\d{1,5}$/.test(values.port)) throw new Error("--port must be a number");
  const tailnet = values.tailnet ?? null;
  if (tailnet !== null && !TAILNET.test(tailnet)) {
    throw new Error("--tailnet must be a Tailscale address (100.64.0.0/10)");
  }
  if (tailnet !== null && values.host) throw new Error("--tailnet sets the host: drop --host");
  return {
    port: values.port,
    host: tailnet ?? values.host ?? "127.0.0.1",
    build: !values["no-build"],
    tailnet,
  };
}

/**
 * The local stack's URL with the tailnet address for its host, so the browser on another
 * device and this server reach the same stack (and use the same auth cookie name).
 * Call only after `demoRefusals` accepted the loopback URL.
 */
export function tailnetSupabaseUrl(url: string, tailnet: string): string {
  const parsed = new URL(url);
  parsed.hostname = tailnet;
  return parsed.origin;
}

/** Why this environment must not be served with persona buttons; empty when it may. */
export function demoRefusals(env: Env): string[] {
  const refusals: string[] = [];
  for (const name of ["VERCEL", "CI"]) {
    if (env[name]) refusals.push(`${name} is set: demo:serve is for a local machine only`);
  }
  let host: string | null = null;
  try {
    host = new URL(env.NEXT_PUBLIC_SUPABASE_URL ?? "").hostname;
  } catch {
    // Reported below: no usable URL.
  }
  if (host === null || !LOOPBACK.test(host)) {
    refusals.push(
      "NEXT_PUBLIC_SUPABASE_URL is not the local Supabase stack (run scripts/setup-local-env.sh)",
    );
  }
  if (/^[sr]k_live_/.test(env.STRIPE_SECRET_KEY ?? "")) {
    refusals.push("STRIPE_SECRET_KEY is a live key: use a test key");
  }
  return refusals;
}

/**
 * The env files that apply, first wins: the dev ones (so the build sees the local stack, as
 * `next dev` does) and then every file `next build` and `next start` load themselves. All of
 * them are read and checked, so a value that only sits in, say, `.env.production` cannot slip
 * past `demoRefusals`.
 */
export const ENV_FILES = [
  ".env.development.local",
  ".env.production.local",
  ".env.local",
  ".env.development",
  ".env.production",
  ".env",
] as const;

/**
 * The environment of the build and the server: the shell, then `files` in order (first wins,
 * like Next), plus what makes it the demo. `ALLOWED_EMAILS` is emptied so every persona
 * can sign in; set here it also beats the `.env` files Next loads itself.
 */
export function demoEnv(shell: Env, ...files: Env[]): Env {
  const merged: Env = Object.assign({}, ...[...files].reverse(), shell);
  return {
    ...merged,
    NODE_ENV: "production",
    NEXT_PUBLIC_DEV_LOGIN: "true",
    ALLOWED_EMAILS: "",
    [DEMO_DIST_ENV]: DEMO_DIST_DIR,
  };
}
