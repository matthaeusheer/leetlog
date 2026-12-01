import { generateLog } from "./generate";
import { DEMO_PROFILE, PERSONAS } from "./profiles";
import { renderKnowledgeSql, renderLogSql, replaceBlock } from "./render";

export const DEMO_SEED_PATH = "supabase/demo-seed.sql";
export const PERSONA_SEED_PATH = "supabase/seed.sql";

/**
 * Session setting that limits `supabase/seed.sql` to one persona (by email), so one
 * persona can be re-seeded on the shared local stack without touching the others:
 * `psql -1 -c "set leetlog.only_persona = 'peter@leetlog.test'" -f supabase/seed.sql`.
 * Unset or empty: every persona.
 */
export const ONLY_PERSONA_SETTING = "leetlog.only_persona";

/** `supabase/demo-seed.sql` with its generated block refreshed. */
export function buildDemoSeed(current: string): string {
  return replaceBlock(current, "demo", renderLogSql(generateLog(DEMO_PROFILE)));
}

/** `supabase/seed.sql` with every persona's generated block refreshed. */
export function buildPersonaSeed(current: string): string {
  let file = current;
  for (const persona of PERSONAS) {
    if (!persona.profile) continue;
    const log = generateLog(persona.profile);
    const knowledge = persona.knowledge
      ? renderKnowledgeSql(
          persona.knowledge,
          log.problems.map((p) => p.name),
        )
      : "";
    const body = [
      "do $persona$",
      "declare",
      `  uid uuid := '${persona.id}';`,
      "begin",
      `  if coalesce(current_setting('${ONLY_PERSONA_SETTING}', true), '') not in ('', '${persona.email}') then`,
      "    return;",
      "  end if;",
      "",
      renderLogSql(log),
      ...(knowledge ? ["", knowledge] : []),
      "end",
      "$persona$;",
    ].join("\n");
    file = replaceBlock(file, persona.email, body);
  }
  return file;
}
