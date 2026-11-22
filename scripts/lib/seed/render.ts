import type { GeneratedLog } from "./generate";
import { type KnowledgeSelection, knowledgeLinks, PATTERNS, TEMPLATES } from "./knowledge";

const text = (value: string | null) =>
  value === null ? "null::text" : `'${value.replaceAll("'", "''")}'`;
const int = (value: number | null) => (value === null ? "null::int" : String(value));

/**
 * SQL that inserts a generated log for the user in the plpgsql variable `uid`.
 * Dates are `current_date - n`, so the log is as fresh as the day it is applied.
 */
export function renderLogSql(log: GeneratedLog, indent = "  "): string {
  const problemRows = log.problems.map(
    (p) =>
      `${indent}    (${text(p.name)}, ${int(p.leetcodeNumber)}, ${text(p.url)}, '${p.difficulty}', ${text(p.topic)}, ${p.solvedBefore}, ${p.createdAgo})`,
  );
  const attemptRows = log.attempts.map(
    (a) =>
      `${indent}    (${text(a.problem)}, ${a.ago}, ${a.minutes}, '${a.solved}', ${int(a.redoIn)}, ${text(a.reflection)})`,
  );
  const lines = [
    `${indent}-- Problems (generated)`,
    `${indent}insert into public.problems`,
    `${indent}  (user_id, name, leetcode_number, url, difficulty, topic_id, solved_before, created_at, updated_at)`,
    `${indent}select uid, v.name, v.num, v.url, v.diff::public.difficulty, t.id, v.before,`,
    `${indent}       (current_date - v.created)::timestamptz + interval '12 hours',`,
    `${indent}       (current_date - v.created)::timestamptz + interval '12 hours'`,
    `${indent}from (values`,
    problemRows.join(",\n"),
    `${indent}) as v (name, num, url, diff, topic, before, created)`,
    `${indent}join public.topics t on t.user_id = uid and t.name = v.topic;`,
  ];
  if (log.attempts.length > 0) {
    lines.push(
      "",
      `${indent}-- Attempts (generated): problem, days ago, minutes, outcome, redo in N days, reflection`,
      `${indent}insert into public.attempts`,
      `${indent}  (user_id, problem_id, attempted_on, time_taken_min, solved, redo_on, reflection, created_at, updated_at)`,
      `${indent}select uid, p.id, current_date - v.ago, v.minutes, v.solved::public.solve_status,`,
      `${indent}       current_date + v.redo, v.reflection,`,
      `${indent}       (current_date - v.ago)::timestamptz + interval '12 hours',`,
      `${indent}       (current_date - v.ago)::timestamptz + interval '12 hours'`,
      `${indent}from (values`,
      attemptRows.join(",\n"),
      `${indent}) as v (name, ago, minutes, solved, redo, reflection)`,
      `${indent}join public.problems p on p.user_id = uid and p.name = v.name;`,
    );
  }
  return lines.join("\n");
}

const marker = (kind: "BEGIN" | "END", name: string) =>
  `-- ${kind} GENERATED ${name} (pnpm seed:generate; do not edit by hand)`;

/** Replaces the text between a block's markers; throws if the markers are missing. */
export function replaceBlock(file: string, name: string, body: string): string {
  const begin = marker("BEGIN", name);
  const end = marker("END", name);
  const start = file.indexOf(begin);
  const stop = file.indexOf(end);
  if (start === -1 || stop === -1 || stop < start) {
    throw new Error(`Missing generated block markers for "${name}"`);
  }
  return `${file.slice(0, start)}${begin}\n${body}\n${file.slice(stop)}`;
}

// Postgres escape-string literal: keeps real newlines readable in the TS source and exact in SQL.
const e = (value: string) =>
  `E'${value.replaceAll("\\", "\\\\").replaceAll("'", "''").replaceAll("\n", "\\n")}'`;
const lines = (items: string[]) => e(items.map((item) => `- ${item}`).join("\n"));

/**
 * SQL for a persona's extra Templates, Patterns and links (on top of the two
 * defaults the sign-up trigger creates), for the user in the plpgsql variable `uid`.
 * Links to Problems only cover the Problems in `problemNames`.
 */
export function renderKnowledgeSql(
  selection: KnowledgeSelection,
  problemNames: string[],
  indent = "  ",
): string {
  const templates = TEMPLATES.filter((t) => selection.templates.includes(t.name));
  const patterns = PATTERNS.filter((p) => selection.patterns.includes(p.title));
  const links = knowledgeLinks(selection, problemNames);
  const out: string[] = [];
  if (templates.length > 0) {
    out.push(
      `${indent}-- Templates (generated)`,
      `${indent}insert into public.templates`,
      `${indent}  (user_id, name, topic_id, signals, data_structures, time_complexity, space_complexity, variations, pitfalls)`,
      `${indent}select uid, v.name, t.id, v.signals, v.ds, v.time, v.space, v.variations, v.pitfalls`,
      `${indent}from (values`,
      templates
        .map(
          (t) =>
            `${indent}    (${text(t.name)}, ${text(t.topic)}, ${lines(t.signals)}, ${lines(t.dataStructures)}, ${text(t.time)}, ${text(t.space)}, ${lines(t.variations)}, ${lines(t.pitfalls)})`,
        )
        .join(",\n"),
      `${indent}) as v (name, topic, signals, ds, time, space, variations, pitfalls)`,
      `${indent}join public.topics t on t.user_id = uid and t.name = v.topic;`,
      "",
      `${indent}insert into public.code_examples (user_id, template_id, title, language, code, position)`,
      `${indent}select uid, tpl.id, v.title, 'python', v.code, 0`,
      `${indent}from (values`,
      templates
        .map(
          (t) =>
            `${indent}    (${text(t.name)}, ${text(t.example.title)}, ${e(t.example.code.join("\n"))})`,
        )
        .join(",\n"),
      `${indent}) as v (template, title, code)`,
      `${indent}join public.templates tpl on tpl.user_id = uid and tpl.name = v.template;`,
    );
  }
  if (patterns.length > 0) {
    out.push(
      ...(out.length > 0 ? [""] : []),
      `${indent}-- Patterns (generated)`,
      `${indent}insert into public.patterns (user_id, title, section, rule, why, example, trap)`,
      `${indent}values`,
      patterns
        .map(
          (p) =>
            `${indent}  (uid, ${text(p.title)}, ${text(p.section)}, ${text(p.rule)}, ${text(p.why)}, ${text(p.example)}, ${text(p.trap)})`,
        )
        .join(",\n") + ";",
    );
  }
  if (links.length > 0) {
    out.push(
      "",
      `${indent}-- Links (generated): resolved by name; the trigger normalises the order of each pair`,
      `${indent}insert into public.links (user_id, a_kind, a_id, b_kind, b_id)`,
      `${indent}select uid, a.k, a.id, b.k, b.id`,
      `${indent}from (values`,
      links
        .map((l) => `${indent}    ('${l.a[0]}', ${text(l.a[1])}, '${l.b[0]}', ${text(l.b[1])})`)
        .join(",\n"),
      `${indent}) as v (ka, na, kb, nb)`,
      `${indent}join (`,
      `${indent}  select 'problem'::public.entity_kind as k, id, name from public.problems where user_id = uid`,
      `${indent}  union all select 'template', id, name from public.templates where user_id = uid`,
      `${indent}  union all select 'pattern', id, title from public.patterns where user_id = uid`,
      `${indent}  union all select 'topic', id, name from public.topics where user_id = uid`,
      `${indent}) a on a.k = v.ka::public.entity_kind and a.name = v.na`,
      `${indent}join (`,
      `${indent}  select 'problem'::public.entity_kind as k, id, name from public.problems where user_id = uid`,
      `${indent}  union all select 'template', id, name from public.templates where user_id = uid`,
      `${indent}  union all select 'pattern', id, title from public.patterns where user_id = uid`,
      `${indent}  union all select 'topic', id, name from public.topics where user_id = uid`,
      `${indent}) b on b.k = v.kb::public.entity_kind and b.name = v.nb`,
      `${indent}on conflict do nothing;`,
    );
  }
  return out.join("\n");
}
