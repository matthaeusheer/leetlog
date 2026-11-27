"use client";

import { type ChainedCommands, Extension, InputRule } from "@tiptap/core";
import { CharacterCount, Placeholder } from "@tiptap/extensions";
import { Markdown as MarkdownExtension } from "@tiptap/markdown";
import type { EditorState } from "@tiptap/pm/state";
import { EditorContent, useEditor } from "@tiptap/react";
import { useEffect, useRef, useState } from "react";
import { cn } from "@/lib/cn";
import type { MarkdownEditorProps } from "./markdown-editor";
import {
  MarkdownEditorFallback,
  MarkdownTextarea,
  markdownEditorBoxClass,
} from "./markdown-editor";
import {
  canEditLive,
  MARKDOWN_INDENT,
  markdownSchemaExtensions,
  serializeMarkdown,
} from "./markdown-editor-schema";

/** How many list items enclose the cursor (0 outside a list). */
function listDepth(state: EditorState) {
  const { $from } = state.selection;
  let depth = 0;
  for (let level = $from.depth; level > 0; level--) {
    if ($from.node(level).type.name === "listItem") depth++;
  }
  return depth;
}

/**
 * Indents typed at the start of a bullet work as in Markdown, two spaces per level:
 * "  * x" nests one level, "* x" goes back to the top, and "  x" (no marker) nests like Tab.
 * A marker typed into a line that is already a bullet is swallowed. Tab / Shift-Tab come with
 * the list item; ⌘↵ is left to the host.
 */
const ListKeys = Extension.create({
  name: "listKeys",
  priority: 1000,
  addKeyboardShortcuts() {
    return {
      // Swallowed here (no hard break), so it reaches the host's own ⌘↵ handler.
      "Mod-Enter": () => true,
    };
  },
  addInputRules() {
    /**
     * Moves the bullet from `depth` to `target` levels deep inside the rule's own transaction.
     * A step the list does not allow (no item above to nest under) is a no-op.
     */
    const moveBy = (chain: ChainedCommands, depth: number, target: number) => {
      let next = chain;
      for (let level = depth; level < target; level++) next = next.sinkListItem("listItem");
      for (let level = depth; level > target; level--) next = next.liftListItem("listItem");
      next.run();
    };
    return [
      new InputRule({
        // Spaces, then a bullet marker and a space: the absolute level.
        find: /^( *)[*+-] $/,
        handler: ({ state, range, match, chain }) => {
          const depth = listDepth(state);
          if (depth === 0) return null;
          moveBy(chain().deleteRange(range), depth, Math.floor(match[1].length / 2) + 1);
        },
      }),
      new InputRule({
        // Spaces, then text: nest by the spaces, relative to the line above (like Tab).
        find: /^( {2,})([^\s*+-])$/,
        handler: ({ state, range, match, chain }) => {
          const depth = listDepth(state);
          if (depth === 0) return null;
          moveBy(
            chain().insertContentAt(range, match[2]),
            depth,
            depth + Math.floor(match[1].length / 2),
          );
        },
      }),
    ];
  },
});

/** The Tiptap editor behind `MarkdownEditor`; loaded only when a field mounts. */
export default function MarkdownEditorLive(props: MarkdownEditorProps) {
  // Text the schema cannot hold keeps a plain textarea, so nothing is lost (also when such text
  // arrives later, from outside).
  const [live, setLive] = useState(() => canEditLive(props.value));
  return live ? (
    <LiveField {...props} onUnmodelled={() => setLive(false)} />
  ) : (
    <MarkdownTextarea {...props} />
  );
}

function LiveField({
  value,
  onChange,
  onUnmodelled,
  readOnly = false,
  required,
  maxLength,
  placeholder,
  id,
  autoFocus,
  className,
  onKeyDown,
  "aria-label": ariaLabel,
  "aria-labelledby": ariaLabelledBy,
}: MarkdownEditorProps & { onUnmodelled: () => void }) {
  // The Markdown last sent up, so a value that only echoes it does not reset the cursor.
  const emitted = useRef(value);
  // The text as given and as the editor writes it: an edit that is undone sends the given text
  // back, so normalising alone never leaves the host dirty.
  const given = useRef({ raw: value, normalised: "" });
  const onChangeRef = useRef(onChange);
  onChangeRef.current = onChange;
  const onUnmodelledRef = useRef(onUnmodelled);
  onUnmodelledRef.current = onUnmodelled;

  const editor = useEditor({
    immediatelyRender: false,
    editable: !readOnly,
    autofocus: autoFocus && !readOnly ? "end" : false,
    content: value,
    contentType: "markdown",
    extensions: [
      ...markdownSchemaExtensions,
      MarkdownExtension.configure({ indentation: MARKDOWN_INDENT }),
      ListKeys,
      ...(placeholder ? [Placeholder.configure({ placeholder })] : []),
      ...(maxLength ? [CharacterCount.configure({ limit: maxLength })] : []),
    ],
    editorProps: {
      attributes: {
        ...(id ? { id } : {}),
        role: "textbox",
        "aria-multiline": "true",
        ...(ariaLabel ? { "aria-label": ariaLabel } : {}),
        ...(ariaLabelledBy ? { "aria-labelledby": ariaLabelledBy } : {}),
        ...(readOnly ? { "aria-readonly": "true", "aria-disabled": "true" } : {}),
        ...(required ? { "aria-required": "true" } : {}),
        class: "markdown min-h-full text-16 text-gray-12 focus:outline-none sm:text-14",
      },
    },
    onCreate: ({ editor: created }) => {
      given.current.normalised = serializeMarkdown(created.getJSON());
    },
    onUpdate: ({ editor: current }) => {
      const written = serializeMarkdown(current.getJSON());
      const next = written === given.current.normalised ? given.current.raw : written;
      if (next === emitted.current) return;
      emitted.current = next;
      onChangeRef.current?.(next);
    },
  });

  useEffect(() => {
    editor?.setEditable(!readOnly, false);
  }, [editor, readOnly]);

  // A new value from outside (another item, a reset) replaces the text.
  useEffect(() => {
    if (!editor || value === emitted.current) return;
    if (!canEditLive(value)) {
      onUnmodelledRef.current();
      return;
    }
    emitted.current = value;
    editor.commands.setContent(value, { contentType: "markdown", emitUpdate: false });
    given.current = { raw: value, normalised: serializeMarkdown(editor.getJSON()) };
  }, [editor, value]);

  if (!editor) {
    return <MarkdownEditorFallback value={value} placeholder={placeholder} className={className} />;
  }
  return (
    <div className="relative">
      <EditorContent
        editor={editor}
        className={cn(
          markdownEditorBoxClass,
          readOnly ? "cursor-default" : "cursor-text",
          className,
        )}
        onKeyDown={onKeyDown}
        onMouseDown={(event) => {
          // A click on the padding below the text still puts the cursor in it.
          if (event.target === event.currentTarget) {
            event.preventDefault();
            editor.commands.focus("end");
          }
        }}
      />
      {required ? (
        // The form's own "required" check, which a contenteditable has not. It sits at the
        // field's foot, so the browser's message points at the field; focus goes on to the text.
        <input
          tabIndex={-1}
          aria-hidden
          required
          value={value}
          onChange={() => {}}
          onFocus={() => editor.commands.focus("end")}
          className="pointer-events-none absolute bottom-0 left-3 size-px opacity-0"
        />
      ) : null}
    </div>
  );
}
