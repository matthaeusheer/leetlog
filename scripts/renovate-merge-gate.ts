/**
 * Merge gate: the only way the Renovate fix agent (docs/adr/0014) and the Improvement loop's
 * Owner feedback records (docs/adr/0025) merge. Reads the PR with `gh`,
 * asks the pure decision in scripts/lib/merge-gate.ts, and merges with a merge commit.
 *
 *   pnpm renovate:merge-gate <pr-number> [--dry-run]
 *
 * Exit 0: merged (with --dry-run: would merge). Exit 1: refused, reason on stderr.
 * Exit 2: bad arguments, or `gh` failed.
 *
 * The merge is pinned to the head commit that was checked (--match-head-commit), so a push between
 * the check and the merge makes GitHub reject it instead of merging unchecked code.
 */
import { execFileSync } from "node:child_process";
import { parseArgs } from "node:util";
import { decideMerge, type PullRequest } from "./lib/merge-gate";

const FIELDS =
  "number,state,isDraft,baseRefName,headRefName,headRefOid,author,labels,mergeable,statusCheckRollup,files";

function infra(message: string): never {
  console.error(message);
  process.exit(2);
}

function gh(args: string[]): string {
  try {
    return execFileSync("gh", args, { encoding: "utf8", stdio: ["ignore", "pipe", "pipe"] });
  } catch (e) {
    const stderr = (e as { stderr?: string }).stderr?.trim();
    return infra(`gh ${args.slice(0, 2).join(" ")} failed: ${stderr || String(e)}`);
  }
}

function parse() {
  try {
    return parseArgs({
      allowPositionals: true,
      options: { "dry-run": { type: "boolean", default: false } },
    });
  } catch (e) {
    return infra(`Bad arguments: ${e instanceof Error ? e.message : String(e)}`);
  }
}

const { values, positionals } = parse();
if (positionals.length !== 1 || !/^[1-9]\d*$/.test(positionals[0])) {
  infra("Usage: pnpm renovate:merge-gate <pr-number> [--dry-run]");
}
const number = positionals[0];

let pr: PullRequest & { headRefOid: string };
try {
  pr = JSON.parse(gh(["pr", "view", number, "--json", FIELDS]));
} catch (e) {
  infra(`Cannot parse gh output: ${e instanceof Error ? e.message : String(e)}`);
}

const decision = decideMerge(pr);
const subject = `PR #${pr.number} (${pr.headRefName} @ ${pr.headRefOid.slice(0, 7)})`;
if (!decision.merge) {
  console.error(`REFUSE ${subject}: ${decision.reason}`);
  process.exit(1);
}
if (values["dry-run"]) {
  console.log(`MERGE ${subject}: would merge with a merge commit (dry run, nothing merged)`);
  process.exit(0);
}
// Renovate recreates its own branches when needed, and the fix agent's renovate-fix/* and
// renovate-revert/* branches and the improvement-feedback/* records are single-use, so deleting the
// merged branch is safe.
gh(["pr", "merge", number, "--merge", "--delete-branch", "--match-head-commit", pr.headRefOid]);
console.log(`MERGED ${subject} with a merge commit`);
