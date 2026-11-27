import type { JSONContent, MarkdownToken } from "@tiptap/core";
import { MarkdownManager } from "@tiptap/markdown";
import StarterKit from "@tiptap/starter-kit";

/**
 * The nodes and marks of a Markdown field (ADR 0015): what Markdown can say and the app renders.
 * Shared by the live editor and its round-trip tests, so both use one schema.
 */
export const markdownSchemaExtensions = [
  StarterKit.configure({
    // Not Markdown: Cmd+U would make text nothing can store.
    underline: false,
    // Classes as the `Markdown` renderer draws them.
    link: {
      openOnClick: false,
      autolink: true,
      defaultProtocol: "https",
      HTMLAttributes: { class: "text-accent-text underline underline-offset-2" },
    },
    code: { HTMLAttributes: { class: "rounded-chip bg-gray-3 px-1 font-mono text-13" } },
    codeBlock: {
      HTMLAttributes: { class: "code-block rounded-card border border-gray-6 font-mono text-13" },
    },
  }),
];

/** Nested lists indent by two spaces. */
export const MARKDOWN_INDENT = { style: "space", size: 2 } as const;

const manager = new MarkdownManager({
  extensions: markdownSchemaExtensions,
  indentation: MARKDOWN_INDENT,
});

export function parseMarkdown(markdown: string): JSONContent {
  return manager.parse(markdown);
}

const isEmptyParagraph = (node: JSONContent) => node.type === "paragraph" && !node.content?.length;

/** Markdown of a document; empty paragraphs (Enter twice) are spacing, not text. */
export function serializeMarkdown(doc: JSONContent): string {
  const content = (doc.content ?? []).filter((node) => !isEmptyParagraph(node));
  return content.length ? manager.serialize({ ...doc, content }).trim() : "";
}

/** Syntax the schema has no node for: the live editor would drop or escape it. */
const UNMODELLED = new Set(["table", "html", "image", "def"]);

function modelled(tokens: MarkdownToken[] | undefined): boolean {
  return (tokens ?? []).every(
    (token) =>
      !UNMODELLED.has(token.type ?? "") &&
      !(token.type === "list_item" && token.task) &&
      modelled(token.tokens) &&
      modelled(token.items),
  );
}

/**
 * Whether the live editor keeps this text's meaning. Text with tables, HTML, images, task lists or
 * link references stays in a plain textarea, untouched (ADR 0015).
 */
export function canEditLive(markdown: string): boolean {
  const tokens = manager.instance.lexer(markdown);
  return Object.keys(tokens.links).length === 0 && modelled(tokens as MarkdownToken[]);
}
