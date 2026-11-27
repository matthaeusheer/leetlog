"use client";

import { Extension, InputRule } from "@tiptap/core";
import { Placeholder } from "@tiptap/extensions";
import { Markdown as MarkdownExtension } from "@tiptap/markdown";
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

const inListItem = (editor: { isActive: (name: string) => boolean }) => editor.isActive("listItem");

/** Tab / two spaces nest a bullet, Shift-Tab un-nests it; ⌘↵ is left to the host (save). */
const ListKeys = Extension.create({
  name: "listKeys",
  priority: 1000,
  addKeyboardShortcuts() {
    return {
      // Inside a list, Tab never leaves the field (the first item cannot nest); outside it moves on.
      Tab: () => {
        if (!inListItem(this.editor)) return false;
        this.editor.commands.sinkListItem("listItem");
        return true;
      },
      "Shift-Tab": () => {
        if (!inListItem(this.editor)) return false;
        this.editor.commands.liftListItem("listItem");
        return true;
      },
      // Swallowed here (no hard break), so it reaches the host's own ⌘↵ handler.
      "Mod-Enter": () => true,
    };
  },
  addInputRules() {
    return [
      new InputRule({
        // Two spaces at the start of a bullet's text.
        find: /^ {2}$/,
        handler: ({ state, range, chain, can }) => {
          const { $from } = state.selection;
          if ($from.node(-1)?.type.name !== "listItem" || !can().sinkListItem("listItem")) {
            return null;
          }
          chain().deleteRange(range).sinkListItem("listItem").run();
        },
      }),
    ];
  },
});

/** The Tiptap editor behind `MarkdownEditor`; loaded only when a field mounts. */
export default function MarkdownEditorLive(props: MarkdownEditorProps) {
  // Decided once: text the schema cannot hold keeps a plain textarea, so nothing is lost.
  const [live] = useState(() => canEditLive(props.value));
  return live ? <LiveField {...props} /> : <MarkdownTextarea {...props} />;
}

function LiveField({
  value,
  onChange,
  readOnly = false,
  required,
  placeholder,
  id,
  autoFocus,
  className,
  onKeyDown,
  "aria-label": ariaLabel,
  "aria-labelledby": ariaLabelledBy,
}: MarkdownEditorProps) {
  // The Markdown last sent up, so a value that only echoes it does not reset the cursor.
  const emitted = useRef(value);
  const onChangeRef = useRef(onChange);
  onChangeRef.current = onChange;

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
    onUpdate: ({ editor: current }) => {
      const next = serializeMarkdown(current.getJSON());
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
    emitted.current = value;
    editor.commands.setContent(value, { contentType: "markdown", emitUpdate: false });
  }, [editor, value]);

  if (!editor) {
    return <MarkdownEditorFallback value={value} placeholder={placeholder} className={className} />;
  }
  return (
    <>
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
        // The form's own "required" check, which a contenteditable has not.
        <input
          tabIndex={-1}
          aria-hidden
          required
          value={value}
          onChange={() => {}}
          onFocus={() => editor.commands.focus("end")}
          className="sr-only"
        />
      ) : null}
    </>
  );
}
