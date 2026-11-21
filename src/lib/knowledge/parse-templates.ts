/**
 * Parser for the template Markdown format (handover Appendix A):
 *
 *   # <Template name>
 *   ## Topic | Signals | Data structures | Template | Time complexity |
 *      Space complexity | Variations | Pitfalls | Problems
 *   ### <Example title>   (under "Template", followed by a fenced code block)
 *
 * Several templates may be pasted at once; `---` separators and headings
 * that don't introduce a template section (e.g. "# Appendix A") are ignored.
 */

export type ProblemRef = { name: string | null; number: number | null };

export type ParsedCodeExample = { title: string; language: string; code: string };

export type ParsedTemplate = {
  name: string;
  topic: string | null;
  signals: string | null;
  dataStructures: string | null;
  timeComplexity: string | null;
  spaceComplexity: string | null;
  variations: string | null;
  pitfalls: string | null;
  examples: ParsedCodeExample[];
  problems: ProblemRef[];
};

const SECTION_KEYS = {
  topic: "topic",
  signals: "signals",
  "data structures": "dataStructures",
  template: "template",
  "time complexity": "timeComplexity",
  "space complexity": "spaceComplexity",
  variations: "variations",
  pitfalls: "pitfalls",
  problems: "problems",
} as const;

type SectionKey = (typeof SECTION_KEYS)[keyof typeof SECTION_KEYS];

type Draft = {
  name: string;
  sections: Partial<Record<SectionKey, string[]>>;
  examples: ParsedCodeExample[];
};

const clean = (lines: string[] | undefined) => {
  const text = (lines ?? []).join("\n").trim();
  return text ? text : null;
};

/** Splits on commas outside parentheses: "Pow(x, n) (50), Same Tree (100)". */
export function splitTopLevel(text: string, separators = ","): string[] {
  const parts: string[] = [];
  let depth = 0;
  let current = "";
  for (const char of text) {
    if (char === "(") depth++;
    if (char === ")") depth = Math.max(0, depth - 1);
    if (depth === 0 && separators.includes(char)) {
      parts.push(current);
      current = "";
    } else current += char;
  }
  parts.push(current);
  return parts.map((part) => part.trim()).filter(Boolean);
}

/** "Max Depth of Binary Tree (104)" → { name, number }; "104" → { number }. */
export function parseProblemRef(text: string): ProblemRef {
  const trimmed = text.trim();
  if (/^\d+$/.test(trimmed)) return { name: null, number: Number(trimmed) };
  const match = /^(.*?)\s*\((\d+)\)$/.exec(trimmed);
  if (match) return { name: match[1].trim() || null, number: Number(match[2]) };
  return { name: trimmed, number: null };
}

export function parseTemplates(markdown: string): ParsedTemplate[] {
  const drafts: Draft[] = [];
  let current: Draft | null = null;
  let section: SectionKey | null = null;
  let pendingTitle: string | null = null;
  let fence: { language: string; lines: string[]; title: string | null } | null = null;
  let headingCandidate: string | null = null;

  for (const line of markdown.replace(/\r\n/g, "\n").split("\n")) {
    if (fence) {
      if (/^\s*```\s*$/.test(line)) {
        if (current && section === "template") {
          current.examples.push({
            title: fence.title ?? `Example ${current.examples.length + 1}`,
            language: fence.language || "python",
            code: fence.lines.join("\n"),
          });
        } else if (current && section) {
          const lines = current.sections[section] ?? [];
          current.sections[section] = lines;
          lines.push(`\`\`\`${fence.language}`, ...fence.lines, "```");
        }
        fence = null;
        pendingTitle = null;
      } else fence.lines.push(line);
      continue;
    }

    const fenceOpen = /^\s*```\s*([\w+-]*)\s*$/.exec(line);
    if (fenceOpen) {
      fence = { language: fenceOpen[1], lines: [], title: pendingTitle };
      continue;
    }

    const h1 = /^#\s+(.+?)\s*$/.exec(line);
    if (h1) {
      // A template starts at an H1 that is followed by at least one known `##` section.
      headingCandidate = h1[1];
      current = null;
      section = null;
      continue;
    }

    const h2 = /^##\s+(.+?)\s*$/.exec(line);
    if (h2) {
      const key = SECTION_KEYS[h2[1].toLowerCase() as keyof typeof SECTION_KEYS];
      if (key && headingCandidate) {
        current = { name: headingCandidate, sections: {}, examples: [] };
        drafts.push(current);
        headingCandidate = null;
      }
      section = key && current ? key : null;
      continue;
    }

    const h3 = /^###\s+(.+?)\s*$/.exec(line);
    if (h3 && section === "template") {
      pendingTitle = h3[1];
      continue;
    }

    if (/^\s*---+\s*$/.test(line)) continue;
    if (current && section && section !== "template") {
      const lines = current.sections[section] ?? [];
      current.sections[section] = lines;
      lines.push(line);
    }
  }

  return drafts.map((draft) => ({
    name: draft.name,
    topic: clean(draft.sections.topic),
    signals: clean(draft.sections.signals),
    dataStructures: clean(draft.sections.dataStructures),
    timeComplexity: clean(draft.sections.timeComplexity),
    spaceComplexity: clean(draft.sections.spaceComplexity),
    variations: clean(draft.sections.variations),
    pitfalls: clean(draft.sections.pitfalls),
    examples: draft.examples,
    problems: splitTopLevel(clean(draft.sections.problems) ?? "", ",\n").map(parseProblemRef),
  }));
}

/** Serialises a template back to the import format (round-trips with parseTemplates). */
export function templateToMarkdown(template: ParsedTemplate): string {
  const parts = [`# ${template.name}`];
  const add = (heading: string, body: string | null) => {
    if (body) parts.push(`## ${heading}\n${body}`);
  };
  add("Topic", template.topic);
  add("Signals", template.signals);
  add("Data structures", template.dataStructures);
  if (template.examples.length) {
    parts.push(
      `## Template\n\n${template.examples
        .map(
          (example) => `### ${example.title}\n\`\`\`${example.language}\n${example.code}\n\`\`\``,
        )
        .join("\n\n")}`,
    );
  }
  add("Time complexity", template.timeComplexity);
  add("Space complexity", template.spaceComplexity);
  add("Variations", template.variations);
  add("Pitfalls", template.pitfalls);
  add(
    "Problems",
    template.problems
      .map((ref) =>
        ref.name && ref.number ? `${ref.name} (${ref.number})` : (ref.name ?? String(ref.number)),
      )
      .join(", ") || null,
  );
  return `${parts.join("\n\n")}\n`;
}
