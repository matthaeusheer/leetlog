"use client";

import { closeBrackets, closeBracketsKeymap } from "@codemirror/autocomplete";
import {
  defaultKeymap,
  history,
  historyKeymap,
  indentLess,
  indentMore,
} from "@codemirror/commands";
import {
  bracketMatching,
  HighlightStyle,
  indentOnInput,
  indentUnit,
  type LanguageSupport,
  syntaxHighlighting,
  syntaxTree,
} from "@codemirror/language";
import {
  EditorSelection,
  EditorState,
  type Extension,
  type Range,
  Transaction,
} from "@codemirror/state";
import {
  Decoration,
  type DecorationSet,
  drawSelection,
  EditorView,
  type KeyBinding,
  keymap,
  placeholder,
  ViewPlugin,
  type ViewUpdate,
} from "@codemirror/view";
import { tags } from "@lezer/highlight";
import { useEffect, useId, useRef, useState } from "react";
import { cn } from "@/lib/cn";
import { codeLanguage } from "@/lib/code-languages";
import {
  CodeEditorFallback,
  type CodeEditorProps,
  CodeTextarea,
  codeEditorBoxClass,
} from "./code-editor";

/** The code block's Shiki theme, by Lezer tag (colors in tokens.css, light and dark). */
const shikiLook = HighlightStyle.define([
  {
    tag: [
      tags.keyword,
      tags.controlKeyword,
      tags.definitionKeyword,
      tags.moduleKeyword,
      tags.operatorKeyword,
      tags.modifier,
      tags.arithmeticOperator,
      tags.compareOperator,
      tags.updateOperator,
      tags.definitionOperator,
      tags.bitwiseOperator,
    ],
    color: "var(--code-keyword)",
  },
  {
    tag: [tags.number, tags.bool, tags.null, tags.atom, tags.standard(tags.variableName)],
    color: "var(--code-constant)",
  },
  { tag: [tags.string, tags.special(tags.string), tags.escape], color: "var(--code-string)" },
  { tag: [tags.comment, tags.lineComment], color: "var(--code-comment)" },
  {
    tag: [tags.function(tags.definition(tags.variableName)), tags.meta],
    color: "var(--code-function)",
  },
  { tag: tags.definition(tags.className), color: "var(--code-entity)" },
]);

/** Names Shiki colors as built-ins (Lezer sees plain variables). */
const BUILTINS = new Set(
  (
    "abs all any bin bool bytes callable chr dict divmod enumerate filter float format frozenset " +
    "getattr hasattr hash hex id input int isinstance issubclass iter len list map max min next " +
    "object open ord pow print range repr reversed round set setattr slice sorted str sum super " +
    "tuple type zip"
  ).split(" "),
);
const builtin = Decoration.mark({ attributes: { style: "color: var(--code-constant)" } });
const decorator = Decoration.mark({ attributes: { style: "color: var(--code-function)" } });

function builtinMarks(view: EditorView): DecorationSet {
  const marks: Range<Decoration>[] = [];
  for (const { from, to } of view.visibleRanges) {
    syntaxTree(view.state).iterate({
      from,
      to,
      enter: (node) => {
        if (node.name !== "VariableName") return;
        const parent = node.node.parent?.name;
        if (parent === "Decorator") marks.push(decorator.range(node.from, node.to));
        else if (
          parent !== "FunctionDefinition" &&
          parent !== "ClassDefinition" &&
          BUILTINS.has(view.state.sliceDoc(node.from, node.to))
        )
          marks.push(builtin.range(node.from, node.to));
      },
    });
  }
  return Decoration.set(marks, true);
}

const builtins = ViewPlugin.fromClass(
  class {
    decorations: DecorationSet;
    constructor(view: EditorView) {
      this.decorations = builtinMarks(view);
    }
    update(update: ViewUpdate) {
      if (
        update.docChanged ||
        update.viewportChanged ||
        syntaxTree(update.state) !== syntaxTree(update.startState)
      )
        this.decorations = builtinMarks(update.view);
    }
  },
  { decorations: (plugin) => plugin.decorations },
);

/** Tab: spaces to the next indent stop, or the selected lines one level in. */
function tab(view: EditorView) {
  const { state } = view;
  if (state.selection.ranges.some((range) => !range.empty)) return indentMore(view);
  const unit = state.facet(indentUnit).length;
  view.dispatch(
    state.changeByRange((range) => {
      const line = state.doc.lineAt(range.head);
      const spaces = unit - ((range.head - line.from) % unit);
      return {
        changes: { from: range.head, insert: " ".repeat(spaces) },
        range: EditorSelection.cursor(range.head + spaces),
      };
    }),
    { scrollIntoView: true, userEvent: "input" },
  );
  return true;
}

const editingKeys: KeyBinding[] = [
  { key: "Tab", run: tab, shift: indentLess },
  // Left to the host (⌘↵ saves the Editor), not a blank line.
  { key: "Mod-Enter", run: () => true },
];

const look = EditorView.theme({
  "&": { color: "var(--code-fg)", backgroundColor: "transparent" },
  "&.cm-focused": { outline: "none" },
  ".cm-scroller": { fontFamily: "var(--font-mono)", lineHeight: "1.25rem" },
  ".cm-content": { padding: "var(--spacing-2) 0", caretColor: "var(--fg)" },
  ".cm-line": { padding: "0 var(--spacing-3)" },
  ".cm-cursor, .cm-dropCursor": { borderLeftColor: "var(--fg)" },
  "&.cm-focused > .cm-scroller > .cm-selectionLayer .cm-selectionBackground, .cm-selectionBackground":
    { backgroundColor: "var(--accent-subtle)" },
  ".cm-matchingBracket, &.cm-focused .cm-matchingBracket": {
    backgroundColor: "var(--bg-element-active)",
    color: "inherit",
  },
  ".cm-nonmatchingBracket, &.cm-focused .cm-nonmatchingBracket": {
    backgroundColor: "var(--danger-subtle)",
  },
  ".cm-placeholder": { color: "var(--fg-faint)" },
});

const LEAVE_KEYS = new Set(["Tab", "Shift", "Escape", "Control", "Alt", "Meta"]);

/**
 * Tab indents, so Esc hands Tab back to the page: the first Esc (kept from the host by
 * `data-escape="editor"`, see EditorSheet) lets Tab / Shift-Tab move on; any other key or a new
 * focus takes Tab back, and a second Esc reaches the host.
 * Relies on Radix's Escape listener running first (capture phase on the document): it reads the
 * attribute before this bubble-phase listener flips it.
 */
function escapeHatch(view: EditorView) {
  const take = () => {
    view.setTabFocusMode(false);
    view.dom.dataset.escape = "editor";
  };
  take();
  const onKey = (event: KeyboardEvent) => {
    if (event.key === "Escape" && view.dom.dataset.escape === "editor") {
      view.setTabFocusMode(true);
      view.dom.dataset.escape = "host";
    } else if (!LEAVE_KEYS.has(event.key)) take();
  };
  view.dom.addEventListener("keydown", onKey);
  view.dom.addEventListener("focusin", take);
  return () => {
    view.dom.removeEventListener("keydown", onKey);
    view.dom.removeEventListener("focusin", take);
  };
}

type Setup = {
  language: LanguageSupport;
  indent: string;
  readOnly: boolean;
  /** Id of the keyboard hint the content is described by. */
  described: string;
  label?: string;
  hint?: string;
  onChange: (value: string) => void;
};

function extensions({
  language,
  indent,
  readOnly,
  described,
  label,
  hint,
  onChange,
}: Setup): Extension {
  return [
    EditorState.readOnly.of(readOnly),
    // Read-only: selectable and focusable, but no on-screen keyboard.
    EditorView.editable.of(!readOnly),
    EditorState.tabSize.of(indent.length),
    indentUnit.of(indent),
    EditorView.contentAttributes.of({
      "aria-label": label ?? "Code",
      ...(readOnly ? { tabindex: "0" } : {}),
      "aria-multiline": "true",
      ...(readOnly ? {} : { "aria-describedby": described }),
      spellcheck: "false",
      autocapitalize: "off",
      autocorrect: "off",
    }),
    language,
    syntaxHighlighting(shikiLook),
    builtins,
    look,
    drawSelection(),
    bracketMatching(),
    ...(readOnly
      ? []
      : [
          history(),
          closeBrackets(),
          indentOnInput(),
          hint ? placeholder(hint) : [],
          keymap.of([...editingKeys, ...closeBracketsKeymap, ...historyKeymap, ...defaultKeymap]),
          EditorView.updateListener.of((update) => {
            if (update.docChanged) onChange(update.state.doc.toString());
          }),
        ]),
  ];
}

/** The CodeMirror editor behind `CodeEditor`. */
export default function CodeEditorLive({
  value,
  onChange,
  language,
  readOnly = false,
  placeholder: hint,
  className,
  "aria-label": label,
}: CodeEditorProps) {
  const host = useRef<HTMLDivElement>(null);
  const view = useRef<EditorView | null>(null);
  const described = useId();
  const [support, setSupport] = useState<LanguageSupport | null>(null);
  const [failed, setFailed] = useState(false);
  const registry = codeLanguage(language);
  // The latest handler, without rebuilding the editor on every render.
  const changed = useRef(onChange);
  changed.current = onChange;

  useEffect(() => {
    let cancelled = false;
    registry.editor().then(
      (loaded) => {
        if (!cancelled) setSupport(loaded);
      },
      // The grammar's chunk did not load: a plain field, so typing still works.
      () => {
        if (!cancelled) setFailed(true);
      },
    );
    return () => {
      cancelled = true;
    };
  }, [registry]);

  // biome-ignore lint/correctness/useExhaustiveDependencies: rebuilt per language and mode only; `value` follows below
  useEffect(() => {
    if (!support || !host.current) return;
    const editor = new EditorView({
      parent: host.current,
      state: EditorState.create({
        doc: value,
        extensions: extensions({
          language: support,
          indent: registry.indent,
          readOnly,
          described,
          label,
          hint,
          onChange: (next) => changed.current?.(next),
        }),
      }),
    });
    view.current = editor;
    const release = readOnly ? undefined : escapeHatch(editor);
    return () => {
      release?.();
      editor.destroy();
      view.current = null;
    };
  }, [support, readOnly]);

  // A value set from outside (not typed here) replaces the text.
  useEffect(() => {
    const editor = view.current;
    if (!editor || editor.state.doc.toString() === value) return;
    editor.dispatch({
      changes: { from: 0, to: editor.state.doc.length, insert: value },
      annotations: Transaction.addToHistory.of(false),
    });
  }, [value]);

  if (failed)
    return (
      <CodeTextarea
        value={value}
        onChange={onChange}
        language={language}
        readOnly={readOnly}
        placeholder={hint}
        className={className}
        aria-label={label}
      />
    );
  if (!support)
    return <CodeEditorFallback value={value} placeholder={hint} className={className} />;
  return (
    <>
      <div
        ref={host}
        className={cn(
          codeEditorBoxClass,
          "[&_.cm-content]:min-h-code-min [&_.cm-scroller]:max-h-code-max",
          className,
        )}
      />
      {readOnly ? null : (
        <span id={described} hidden>
          Tab indents. Escape, then Tab, moves to the next field.
        </span>
      )}
    </>
  );
}
