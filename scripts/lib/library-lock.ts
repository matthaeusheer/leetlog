import { spawnSync } from "node:child_process";
import { createHash } from "node:crypto";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { fileURLToPath } from "node:url";

/**
 * The release lock. A Library release that has reached production must never change, or the repo
 * and the database tell different stories. `content/library/releases.lock` holds the SHA-256 of
 * every release file. The generator writes it and refuses to rewrite a locked release; a test fails
 * when a release differs from its entry, or when an entry that is on origin/main has changed.
 */

const root = fileURLToPath(new URL("../../", import.meta.url));
export const LOCK_PATH = join(root, "content/library/releases.lock");

export const sha256 = (text: string) => createHash("sha256").update(text).digest("hex");

export type Lock = Record<string, string>;
export type ReleaseFile = { name: string; text: string };

export function parseLock(text: string): Lock {
  const lock: Lock = {};
  for (const line of text.split("\n")) {
    if (!line.trim() || line.startsWith("#")) continue;
    const [name, hash] = line.trim().split(/\s+/);
    if (!name || !/^[0-9a-f]{64}$/.test(hash ?? "")) throw new Error(`bad lock line: ${line}`);
    lock[name] = hash;
  }
  return lock;
}

export function renderLock(lock: Lock): string {
  return [
    "# SHA-256 of every Library release migration, written by `pnpm library:generate`.",
    "# A release is frozen once merged: add a new one with --new. Never edit by hand.",
    ...Object.entries(lock)
      .sort(([a], [b]) => a.localeCompare(b))
      .map(([name, hash]) => `${name} ${hash}`),
    "",
  ].join("\n");
}

export function loadLock(): Lock {
  try {
    return parseLock(readFileSync(LOCK_PATH, "utf8"));
  } catch (error) {
    if ((error as NodeJS.ErrnoException).code === "ENOENT") return {};
    throw error;
  }
}

/** What is wrong between the release files and the lock; empty when all is well. */
export function lockProblems(releases: ReleaseFile[], lock: Lock, onMain: Lock | null): string[] {
  const problems: string[] = [];
  for (const release of releases) {
    const expected = lock[release.name];
    if (!expected) problems.push(`${release.name} is not in the lock (run pnpm library:generate)`);
    else if (expected !== sha256(release.text))
      problems.push(
        `${release.name} changed after it was locked: a release is frozen, add a new one`,
      );
  }
  for (const name of Object.keys(lock))
    if (!releases.some((release) => release.name === name))
      problems.push(`${name} is locked but the file is missing`);
  for (const [name, hash] of Object.entries(onMain ?? {}))
    if (lock[name] !== hash) problems.push(`${name} is on origin/main and its lock entry changed`);
  return problems;
}

/** The lock as it is on origin/main, or null when that ref is not available (a shallow clone). */
export function lockOnMain(): Lock | null {
  const run = spawnSync("git", ["show", "origin/main:content/library/releases.lock"], {
    cwd: root,
    encoding: "utf8",
  });
  return run.status === 0 ? parseLock(run.stdout) : null;
}
