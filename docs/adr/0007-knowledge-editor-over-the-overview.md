# Templates and Patterns have an overview and an Editor, no page per item

Status: accepted.

## Context

Changing a template took two clicks: its name opened a page that showed the same content as its card, and "Edit" on that page opened the form. The page also was the only place that showed an item's links. A user with 40 templates reads on the overview and wants one click to change something.

## Decision

- The overview (`/templates`, `/patterns`) is where items are **read**: a card shows everything, with the less-needed parts (data structures, variations, further code examples) behind one "Show more" in place, and its links directly, a few per kind and then "+N".
- The item's name opens the **Editor**, a sheet over the overview. It is the only thing the name does. In the Demo the same sheet opens read-only.
- The open item lives in the query string, `/templates?template=<id>` and `/patterns?pattern=<id>`, like the Tracker's `/tracker?problem=<id>`. Opening and closing it changes the URL in the browser only (`history.pushState`): the data is already on the page, so it needs no request, and Back closes it.
- The old page URLs (`/templates/<slug>`, `/patterns/<id>`) redirect in `next.config.ts`, before the session check, so a signed-out deep link keeps its target through login. They are temporary (307): browsers cache a 308 for good.
- A new item is a draft in the Editor, links included. Nothing is stored until Save, so cancelling leaves no "Untitled template" behind.
- Unsaved changes are never dropped silently: closing, Back and links inside the Editor ask first.
- "Paste Markdown" is gone from the app. The parsers and the importer stay for `pnpm seed:knowledge`.

## Consequences

- In-app links use ids, which survive a rename; slugs still resolve for old links.
- Each overview loads the links of all its items, in id batches, because hundreds of ids do not fit in one request URL.
- Nothing shows a single item on its own, so there is no URL to share a "read view" (the app has no sharing).

## Alternatives rejected

- Keeping `/templates/<slug>` as a full-page editor: one click, but it loses the place in the overview, and reading would need a second view again.
- Expanding the form inside the card: cards sit in a column layout that reflows as they grow, and a 390px column is too narrow for code.
- Click a field to edit it in place: reads well, but every field needs its own second click, and Save becomes ambiguous.
