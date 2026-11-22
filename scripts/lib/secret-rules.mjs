// Rules behind scripts/check-secrets.mjs (kept separate so they are unit tested).
// Server secrets may only be read in code that never reaches the browser:
// modules that import "server-only", or route handlers. Nothing secret-looking
// may be exposed through a NEXT_PUBLIC_ variable.

const SECRET_WORDS = "SECRET|PASSWORD|PRIVATE|SERVICE_ROLE|WEBHOOK|TOKEN|DB_URL";
const SERVER_ENV = new RegExp(`process\\.env\\.(\\w*(?:${SECRET_WORDS})\\w*)`, "g");
const PUBLIC_SECRETISH = new RegExp(`\\bNEXT_PUBLIC_\\w*(?:${SECRET_WORDS})\\w*`, "g");

const isTest = (path) => /\.test\.(ts|tsx)$/.test(path);

/** @returns {string[]} human-readable violations for one source file under src/ */
export function checkSourceFile({ path, text }) {
  if (isTest(path)) return [];
  const problems = [];
  for (const match of text.matchAll(PUBLIC_SECRETISH)) {
    problems.push(
      `${path}: ${match[0]} would be sent to the browser; drop the NEXT_PUBLIC_ prefix`,
    );
  }
  const reads = [...text.matchAll(SERVER_ENV)]
    .map((m) => m[1])
    .filter((name) => !name.startsWith("NEXT_PUBLIC_"));
  if (reads.length === 0) return problems;

  const isClient = /^\s*(["'])use client\1/.test(text);
  const isServerSafe = /\bimport\s+["']server-only["']/.test(text) || /\/route\.ts$/.test(path);
  if (isClient || !isServerSafe) {
    const why = isClient
      ? "is a client component"
      : 'neither imports "server-only" nor is a route handler';
    problems.push(`${path}: reads ${[...new Set(reads)].join(", ")} but ${why}`);
  }
  return problems;
}

/** @returns {string[]} violations for an env template or doc listing variable names */
export function checkEnvNames(path, text) {
  return [...text.matchAll(PUBLIC_SECRETISH)].map(
    (m) => `${path}: ${m[0]} looks like a secret but is NEXT_PUBLIC_ (shipped to the browser)`,
  );
}
