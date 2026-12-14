import type { EntityKind } from "@/lib/types";

type LinkRow = { a_kind: EntityKind; a_id: string; b_kind: EntityKind; b_id: string };

export type GapInput = {
  problems: { id: string; name: string; leetcode_number: number | null }[];
  /** Problems with at least one Attempt. */
  attempted: Set<string>;
  templates: { id: string; name: string }[];
  patterns: { id: string; title: string }[];
  links: LinkRow[];
};

/**
 * The Gaps (GLOSSARY): attempted Problems linked to no Template or Pattern, Templates linked to no
 * Problem, Patterns linked to nothing.
 */
export function findGaps({ problems, attempted, templates, patterns, links }: GapInput) {
  const kindsOf = new Map<string, Set<EntityKind>>();
  const note = (id: string, other: EntityKind) => {
    const kinds = kindsOf.get(id) ?? new Set<EntityKind>();
    kinds.add(other);
    kindsOf.set(id, kinds);
  };
  for (const link of links) {
    note(link.a_id, link.b_kind);
    note(link.b_id, link.a_kind);
  }
  const has = (id: string, kind: EntityKind) => kindsOf.get(id)?.has(kind) ?? false;
  return {
    problems_without_template_or_pattern: problems
      .filter((p) => attempted.has(p.id) && !has(p.id, "template") && !has(p.id, "pattern"))
      .map((p) => ({ id: p.id, name: p.name, leetcode_number: p.leetcode_number })),
    templates_without_problems: templates
      .filter((t) => !has(t.id, "problem"))
      .map((t) => ({ id: t.id, name: t.name })),
    patterns_without_links: patterns
      .filter((p) => !kindsOf.has(p.id))
      .map((p) => ({ id: p.id, title: p.title })),
  };
}
