/**
 * Parser for the pattern Markdown format (handover Appendix B):
 *
 *   ## <Section>
 *   ### <Title>
 *   - **Topics:** Recursion, Trees
 *   - **Rule:** …
 *   - **Why:** … / **Example:** … / **Trap:** …
 *   - **Links:** Plain Recursion, Tree DFS; 104, 1448
 *
 * `Links` lists template names and LeetCode numbers (any order; `;` or `,`).
 */

export type ParsedPattern = {
  title: string;
  section: string | null;
  topics: string[];
  rule: string;
  why: string | null;
  example: string | null;
  trap: string | null;
  templateNames: string[];
  problemNumbers: number[];
};

const FIELDS = ["topics", "rule", "why", "example", "trap", "links"] as const;
type Field = (typeof FIELDS)[number];

export function parsePatterns(markdown: string): ParsedPattern[] {
  const patterns: ParsedPattern[] = [];
  let section: string | null = null;
  let current: {
    title: string;
    section: string | null;
    fields: Partial<Record<Field, string[]>>;
  } | null = null;
  let field: Field | null = null;
  let inFence = false;

  const flush = () => {
    if (!current) return;
    const text = (key: Field) => {
      const value = (current?.fields[key] ?? []).join("\n").trim();
      return value || null;
    };
    const links = (text("links") ?? "")
      .split(/[;,]/)
      .map((token) => token.trim())
      .filter(Boolean);
    const rule = text("rule");
    if (rule) {
      patterns.push({
        title: current.title,
        section: current.section,
        topics: (text("topics") ?? "")
          .split(",")
          .map((topic) => topic.trim())
          .filter(Boolean),
        rule,
        why: text("why"),
        example: text("example"),
        trap: text("trap"),
        templateNames: links.filter((token) => !/^\d+$/.test(token)),
        problemNumbers: links.filter((token) => /^\d+$/.test(token)).map(Number),
      });
    }
    current = null;
    field = null;
  };

  for (const line of markdown.replace(/\r\n/g, "\n").split("\n")) {
    if (/^\s*```/.test(line)) inFence = !inFence;

    if (!inFence) {
      const h3 = /^###\s+(.+?)\s*$/.exec(line);
      if (h3) {
        flush();
        current = { title: h3[1], section, fields: {} };
        continue;
      }
      const h2 = /^##?\s+(.+?)\s*$/.exec(line);
      if (h2) {
        flush();
        section = line.startsWith("##") ? h2[1] : null;
        continue;
      }
      const bullet = /^\s*[-*]\s+\*\*(\w+):\*\*\s*(.*)$/.exec(line);
      if (bullet && current) {
        const key = bullet[1].toLowerCase() as Field;
        if ((FIELDS as readonly string[]).includes(key)) {
          field = key;
          current.fields[key] = [bullet[2]];
          continue;
        }
      }
    }

    if (current && field && line.trim() !== "") {
      // Continuation of a multi-line field (indented text or fenced code).
      current.fields[field]?.push(line.replace(/^ {2,4}/, ""));
    }
  }
  flush();
  return patterns;
}

/** Serialises a pattern back to the import format. */
export function patternToMarkdown(pattern: ParsedPattern): string {
  const lines = [`### ${pattern.title}`];
  if (pattern.topics.length) lines.push(`- **Topics:** ${pattern.topics.join(", ")}`);
  lines.push(`- **Rule:** ${pattern.rule}`);
  if (pattern.why) lines.push(`- **Why:** ${pattern.why}`);
  if (pattern.example) lines.push(`- **Example:** ${pattern.example}`);
  if (pattern.trap) lines.push(`- **Trap:** ${pattern.trap}`);
  const links = [pattern.templateNames.join(", "), pattern.problemNumbers.join(", ")].filter(
    Boolean,
  );
  if (links.length) lines.push(`- **Links:** ${links.join("; ")}`);
  return `${lines.join("\n")}\n`;
}
