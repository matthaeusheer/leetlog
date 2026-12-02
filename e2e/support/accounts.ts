/**
 * The E2E suite's addresses. `ALLOWED_EMAILS` is an exact-match list the server reads per request,
 * so the suite cannot invent a new address per test and still be allowed. Instead every worker
 * owns a fixed pool of addresses, all on the allowlist the config gives the server
 * (playwright.config.ts). A test takes the next address of its worker's pool, and the fixture
 * deletes any auth user with that address first: a fresh, throwaway user every time, whatever an
 * earlier (or failed) run left behind.
 */

/** Most workers any run uses (playwright.config.ts `workers`). */
export const MAX_WORKERS = 4;
/**
 * Addresses per worker. A worker runs its tests one after another, and each test deletes the user
 * of the address it takes, so the pool wraps around safely.
 */
const PER_WORKER = 16;

export const E2E_DOMAIN = "example.test";

/** Address `n` of the worker with this `parallelIndex`. */
export function poolAddress(parallelIndex: number, n: number): string {
  if (parallelIndex >= MAX_WORKERS)
    throw new Error(`No E2E address pool for worker ${parallelIndex}`);
  return `e2e-w${parallelIndex}-${n % PER_WORKER}@${E2E_DOMAIN}`;
}

/** Every pool address: the server's `ALLOWED_EMAILS` during the suite. */
export const E2E_ALLOWED_EMAILS = Array.from({ length: MAX_WORKERS }, (_, worker) =>
  Array.from({ length: PER_WORKER }, (_, n) => poolAddress(worker, n)),
).flat();

/** The Demo user the suite seeds for itself (never the local dev one, whose password it lacks). */
export const E2E_DEMO_EMAIL = `e2e-demo@${E2E_DOMAIN}`;
