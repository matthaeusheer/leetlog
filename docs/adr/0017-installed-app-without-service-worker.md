# The Installed app is the web manifest alone, with no service worker

Status: accepted.

## Context

- Owner wants LeetLog installable on phone and desktop, from the browser (no app store), with **LeetLog Test** and **LeetLog** side by side.
- Chromium installs with a manifest only (no service worker required since Chrome 108 / 112). Safari's Add to Home Screen never needed one.
- Every page is per-user, session-bound and RLS-scoped; a cached page is a stale or wrong-user page.

## Decision

| Piece | Choice |
|---|---|
| Install path | Browser-native: Chrome/Edge "Install app", Safari Share → Add to Home Screen. No in-app install button. |
| In-app guidance | Text steps only, collapsed: Settings → Install app. |
| Service worker | None. No offline mode. |
| Per environment | Test environment and PR previews: name **LeetLog Test**, red tile icons. Production: **LeetLog**. Picked at build time from `isTestEnvironment()`. |
| Separation | Different origins (`test.leetlog.dev`, `leetlog.dev`) → separate installs; the manifest `id` stays `/`. |
| iOS | Apple web-app meta (standalone, title per environment), apple-touch-icon per environment. |
| Status bar | `black-translucent` + `viewport-fit=cover`; pages start below the safe-area inset, a dark strip covers it (`--safe-*`, tokens.css). Installed iPhones drew under the status bar with `black` too (#339). |

## Considered options

- **Service worker with offline caching**: pages are per user; a cache can show one user's data after another signs in, or old data after a write. Once shipped, a worker lives on in every browser until it unregisters itself: hard to take back.
- **Pass-through service worker** (fetch handler that does nothing): only there to satisfy old install checks no current browser has.
- **In-app install button** (`beforeinstallprompt`): Chromium only, adds UI the UI rules don't want; the browser already offers it.
- **Same name and icon on both environments**: two identical "LeetLog" icons on one home screen.

## Consequences

- No offline: an Installed app without network shows the browser's offline page.
- Adding a service worker later needs its own ADR (cache rules per user, sign-out purge).
