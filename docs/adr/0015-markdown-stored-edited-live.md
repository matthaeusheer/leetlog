# Markdown stays the stored format; editing is live

Status: accepted.

## Context

Every text field had a textarea of raw Markdown and a rendered preview beside it. The owner wants one field that looks like the result while typing (`**fat**` turns bold, `* ` makes a bullet).

## Decision

- Edit in a WYSIWYG editor (Tiptap/ProseMirror) with Markdown input rules, loaded lazily.
- Store Markdown, as before: the editor parses on open and serialises on change. Nested lists use two-space indents.
- Library content, exports and every renderer keep reading Markdown unchanged.

## Considered options

- **CodeMirror live preview (Obsidian style).** Lossless, but the markers stay visible around the cursor: still two representations.
- **Store ProseMirror JSON.** Exact, but breaks exports, Library files (ADR 0011) and every reader.

## Consequences

- Saving normalises Markdown (`*` bullets may become `-`, spacing tidied). Round-trip tests guard meaning, not bytes.
- Syntax the editor does not model (tables, HTML) must survive untouched or be kept out of these fields.
- Bundle grows; the editor loads only when an Editor or reflection opens.
