<!-- BEGIN:nextjs-agent-rules -->

## This is NOT the Next.js you know

This version has breaking changes — APIs, conventions, and file structure may all differ from your training data. Read the relevant guide in `node_modules/next/dist/docs/` (resolved from this file's directory; in monorepos the `next` package may not be visible from the repo root) before writing any code. Heed deprecation notices.

This block is written and re-added by `next dev` — verify at `node_modules/next/dist/server/lib/generate-agent-files.js`. Removing it from a diff only re-creates the uncommitted change; committing it with your work keeps the tree clean.

<!-- END:nextjs-agent-rules -->

## Agent skills

### Issue tracker

Issues and specs live in GitHub Issues on `matthaeusheer/leetlog` (via `gh`). See `docs/agents/issue-tracker.md`.

### Triage labels

The five default labels: `needs-triage`, `needs-info`, `ready-for-agent`, `ready-for-human`, `wontfix`. See `docs/agents/triage-labels.md`.

### Domain docs

Single-context: `GLOSSARY.md` and `docs/adr/` at the repo root. See `docs/agents/domain.md`.

### UI and working rules

Read `docs/ui-rules.md` and `docs/improvements/lessons.md` (the owner's steer) before any UI or feature change.

### Proof of work in PRs

A PR that changes what a user sees shows it in its body under `## Screenshots`, so it can be reviewed without a demo.

| Change | Show |
|---|---|
| New or changed screen | Each screen at 1280 and 390 px; light and dark where the page has both |
| Changed screen | Before (`origin/main`) and after, side by side in a table |
| Motion (animation, multi-step flow) | A GIF, or key frames in order |
| New or changed user flow | The user journey, step by step: where the entry point is (zoomed in, in its page context), the empty start state, each main step, the result. The full journey once at 1280 dark; samples of key steps at 390 and in light |
| Shared code (component, layout, tokens, CSS) | The other screens that use it, unchanged |
| No visible change | One line: "No UI change" |

- Capture: Playwright scripts, `deviceScaleFactor: 2`, cropped to what changed (`locator.screenshot`); seeded data only.
- Save captures to the session scratchpad, not the worktree.
- Before: run `origin/main` from a temporary worktree on its own port.
- GIF: record with Playwright (`recordVideo`), then `ffmpeg -i in.webm -vf "fps=12,scale=960:-1:flags=lanczos,split[a][b];[a]palettegen[p];[b][p]paletteuse" out.gif`.
- Upload: `scripts/pr-assets.sh <pr-number> <files…>` pushes them to the `pr-assets` branch (never merged) and prints the Markdown to paste.
- Open every image before posting it.
- **Never commit screenshots to a code branch.** Proof of work lives in the PR, not in `docs/` (`docs/screenshots/` is git-ignored).
- Exception: an image the product or a doc actually renders (README GIF, landing showcase, extension icon), and only when the change needs it.

### Showing the running app to the owner

The owner opens it from another device over Tailscale. Persona sign-in must work on the first try.

- Serve a production build, never `next dev` (it compiles on demand and sign-in times out): `devbox run -- pnpm demo:serve --port <free port> --tailnet 100.92.170.15` (in the background, with a long timeout).
- Before sharing: in Playwright, open `http://100.92.170.15:<port>/login`, click a persona, confirm the Dashboard loads. Share the URL only after that passes.
- Code changed: rerun (it rebuilds). Stop it when done.

### Writing docs

Docs are for scanning: tables, one-line bullets and a Mermaid diagram wherever there is a flow, fragments over sentences, bare minimum words. Any prose paragraph gets the same treatment when you touch the doc. Example: `docs/concepts/environments-and-secrets.md`.
