/**
 * No broken links in LeetLog: every literal `href` in app code must lead to a route of the app
 * (internal) or to a page that answers (external). `--offline` checks internal links only (part of
 * `pnpm check`); CI also fetches the external ones.
 *
 *   pnpm check:links [--offline]
 */
import {
  appRoutes,
  type FoundLink,
  findLinks,
  judgeStatus,
  linkKind,
  matchesRoute,
  pathOf,
} from "./lib/link-check";

const offline = process.argv.includes("--offline");
const links = findLinks("src");
const routes = appRoutes("src/app");
const problems: string[] = [];
const warnings: string[] = [];
const at = (link: FoundLink) => `${link.file}:${link.line}`;

for (const link of links) {
  if (linkKind(link.href) === "internal" && !matchesRoute(pathOf(link.href), routes)) {
    problems.push(`${at(link)}  ${link.href}  (no such route)`);
  }
}

/** GET, as some sites refuse HEAD; redirects followed; one retry for a flaky network. */
async function fetchStatus(url: string): Promise<number | string> {
  for (let attempt = 0; ; attempt++) {
    try {
      const response = await fetch(url, {
        redirect: "follow",
        signal: AbortSignal.timeout(20_000),
        headers: { "user-agent": "Mozilla/5.0 (compatible; LeetLog link check)" },
      });
      await response.body?.cancel();
      if (response.status >= 500 && attempt === 0) continue;
      return response.status;
    } catch (error) {
      if (attempt === 0) continue;
      return error instanceof Error ? error.message : String(error);
    }
  }
}

if (!offline) {
  const external = [
    ...new Set(links.filter((l) => linkKind(l.href) === "external").map((l) => l.href)),
  ];
  const results = await Promise.all(
    external.map(async (url) => [url, await fetchStatus(url)] as const),
  );
  for (const [url, status] of results) {
    const where = links
      .filter((link) => link.href === url)
      .map(at)
      .join(", ");
    const verdict = typeof status === "number" ? judgeStatus(status) : "broken";
    if (verdict === "broken") problems.push(`${where}  ${url}  (${status})`);
    if (verdict === "warn")
      warnings.push(`${where}  ${url}  (${status}, refused a bot; check by hand)`);
  }
}

for (const warning of warnings) console.warn(`warning: ${warning}`);
if (problems.length) {
  console.error("Broken links:");
  console.error(problems.join("\n"));
  process.exit(1);
}
console.log(`Links ok: ${links.length} checked${offline ? " (internal only)" : ""}.`);
