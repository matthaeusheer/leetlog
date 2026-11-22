// Secret hygiene guard (docs/specs/security-hardening.md): server secrets are only read
// in server-only code, and no NEXT_PUBLIC_ name looks like a secret. Part of `pnpm check`.
import { readdirSync, readFileSync, statSync } from "node:fs";
import { join } from "node:path";
import { checkEnvNames, checkSourceFile } from "./lib/secret-rules.mjs";

const problems = [];

function walk(dir) {
  for (const name of readdirSync(dir)) {
    const path = join(dir, name);
    if (statSync(path).isDirectory()) walk(path);
    else if (/\.(tsx?|jsx?|mjs)$/.test(name)) {
      problems.push(...checkSourceFile({ path, text: readFileSync(path, "utf8") }));
    }
  }
}

walk("src");
problems.push(...checkEnvNames(".env.example", readFileSync(".env.example", "utf8")));

if (problems.length) {
  console.error("Secret hygiene check failed:");
  console.error(problems.join("\n"));
  process.exit(1);
}
