# Navigation speed

Review item 7: "the Dashboard, Tracker and Templates feel slow to open, each fetches all data on every open". Persona: an impatient power user with 500+ Problems who jumps between views all day.

## Measured first

`pnpm seed:perf --problems 600 --attempts 900`, production build, `scripts/perf-nav.mjs` (server response time, then real sidebar clicks in Chromium). Same machine and data before and after; the VM is ARM with software rendering, so only the ratios mean anything.

| | Before | After |
| --- | --- | --- |
| Server, `/` (Dashboard) | 394 ms, 382 KB | 146 ms, 408 KB |
| Server, `/tracker` | 2661 ms, 7432 KB | 242 ms, 934 KB |
| Server, `/templates` | 198 ms | 50 ms |
| Server, `/patterns` | 229 ms | 72 ms |
| Click Dashboard -> Tracker | 3852 / 5639 ms | 469 / 417 ms |
| Click Tracker -> Templates | 523 / 623 ms | 51 / 43 ms |
| Click Templates -> Dashboard | 1132 / 425 ms | 108 / 129 ms |
| Click 600 ms after load (nothing prefetched yet), Tracker / Templates / Dashboard | not measured | 500 / 75 / 149 ms |

Click rows are two runs each, time until the new page's data is on screen.

## Do we fetch all data on every open?

Yes, by design: every view is a dynamic Server Component that queries Supabase on each navigation, and nothing was kept in the browser. The queries themselves are cheap (6 to 20 ms each at this size, all already in parallel). The time went elsewhere:

1. **The Tracker rendered every row.** 1000+ rows of interactive cells: 7.4 MB of HTML, 2.6 s on the server, and the same again in the browser.
2. **Two Auth round trips per page**, about 90 ms each: the proxy and then the page both called `getUser()`.
3. **No shell, no prefetch.** A dynamic page without a `loading` boundary is not prefetched, so a click showed nothing until the whole page was ready.
4. **No client cache.** Revisiting a view always re-fetched it.
5. Item links (Recent, Due, Topics, template and pattern cards) prefetched every URL in the viewport.

## Decisions

- **Window the Tracker.** Rows are a fixed 32 px, so which Problem blocks are on screen is arithmetic (`features/tracker/windowing.ts`): only blocks near the viewport are in the DOM, fixed-height spacers stand in for the rest. No new dependency, grouping and sorting untouched. Arrow-key navigation and "reveal the row I just added" work through the same offsets.
- **Quick session reads.** The proxy and `requireUser()` use `getClaims()` (the token is checked locally, about 3 ms; projects on a shared secret fall back to Auth). **Server Actions keep verifying with `getUser()`** (`requireWritableUser`), so a revoked session cannot write. RLS scopes every read by the same token either way.
- **`loading.tsx` for every app page.** The sidebar prefetches each page's shell (title and skeleton) with the link, so a click shows the page frame at once and the data streams in. Skeletons carry `data-skeleton`, which the perf script and tests use to tell shell from data. The Dashboard moved into a `(dashboard)` route group so it has its own `loading.tsx`; its URL is unchanged.
- **Prefetch data, not just shells.** The sidebar links prefetch their page's data when the browser has been idle for 1.5 s (Dashboard, Tracker, Templates, Patterns) and as soon as the pointer, focus or a touch arrives (any page, Graph included). Item links inside pages do not prefetch, nor do the logo and the dashboard's goal link. Removing the shell prefetch at hydration was measured and rejected (`initial-load.md`).
- **Share a cache across pages.** `staleTimes` keeps a page's data in the browser for 30 s (default is 0 for dynamic pages), so going back is instant.
- **Stay fresh after logging.** The Tracker applies edits optimistically and marks itself dirty; when the user leaves it (or a save lands after they left) it calls `router.refresh()`, which empties the client cache and re-fetches the page they land on. Server Actions that `revalidatePath` (templates, patterns, links, import) already empty it. Anything new that changes data shown on another page must do one of the two.

## Not done

- The Dashboard's `timings` query reads the attempts of the last 14 weeks (the Solve time trend, newest first); it used to read all of them. PostgREST's 1000-row cap (see `performance-pass.md`) also still applies.
- The click-to-Tracker render is about 400 ms of browser layout for the first window of rows on this VM; a lighter row would help.
- `cacheComponents` and `partialPrefetching` would give a static App Shell, but every page here reads the session, so adopting them is a separate, larger change.
