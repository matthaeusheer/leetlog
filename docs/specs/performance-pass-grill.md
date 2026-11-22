# Performance pass: grill

No human was available, so one pass played both roles: a skeptic asking code-grounded questions, then the product owner and architect answering with the leanest option. The recommended answers became [`performance-pass.md`](performance-pass.md).

## Round 1

**Q1. What does "slow" even mean here? Which pages, on which device?**
The launch checklist says "Lighthouse on `/home` and the dashboard; check image sizes and bundle size". A score on a fast laptop proves nothing.
Answer: Measure `/home` signed out and the six app pages (`/`, `/tracker`, `/graph`, `/templates`, `/patterns`) signed in, with Lighthouse's default mobile preset (simulated 4x CPU slowdown, slow 4G) on a production build against the local stack. Add a stress account (`pnpm seed:perf`: 600 problems, 6000 attempts, 40 templates and patterns, 800 links) because the seeded personas have 35 Problems and hide data-size effects. Keep the numbers honest: the VM is ARM with software canvas rendering, so absolute values are pessimistic and only before/after on the same machine counts.

**Q2. The package says "landing screenshot to `next/image` with `sizes`/`priority` and a WebP/AVIF variant". Is that not already done?**
`product-shot.tsx` already uses `next/image` with `sizes`, `quality={90}` and eager loading, and the HTML already preloads the image. The 300 KB PNG is only a source; the optimizer serves WebP (48 KB at 1080 w, 97 KB at 1920 w).
Answer: Do not redo it. Check only whether enabling AVIF in `images.formats` pays for itself; adopt it if it is measurably smaller and the first request is not slower in a way that matters (the optimizer caches the result), otherwise leave the default.

**Q3. Is `shiki` lazy-loaded? That was the first suspect.**
`code-block.tsx` already imports `shiki/core` and the JavaScript regex engine dynamically, with nine explicit languages and two themes, and nothing imports `shiki` on the landing or dashboard routes.
Answer: Nothing to do. State it as verified in the PR so the next reader does not chase it.

**Q4. `d3-force` is imported statically in `graph-view.tsx`. Should it be code-split?**
Splitting a 15 KB library is not the point. The graph view runs 300 simulation ticks inside `useMemo` while rendering, and it is a client component, so the server does that work for the HTML (about 2.3 s of CPU for 600 Problems and 800 links) and the browser then does it again on hydration. The canvas it draws is empty in the HTML anyway.
Answer: Load `GraphView` client-only (`next/dynamic`, `ssr: false`) from a small `GraphScreen` wrapper. The empty state (new account) stays in the wrapper so it still renders on the server, and the loading state paints the page title so first paint does not regress. Accept only if server time drops and Lighthouse FCP/LCP do not get worse (a first attempt without the title placeholder moved LCP from 1.1 s to 5.3 s and was rejected).

---

**Q5. The command palette is mounted on every app page. Is its code loaded with every page for something opened maybe once?**
Answer: Measured: the cmdk chunk is 12 KB gzipped. Not worth a loading state on a keyboard shortcut. Skip.

---

**Q6. Lighthouse reports a total blocking time of minutes on every page with the landing lamp. Is that a measurement bug or real?**
The `HeatmapLamp` canvas runs `requestAnimationFrame` while the hero is on screen. A longtask observer on `/login` and `/home` shows a task of about 78 ms back to back for as long as the page is open (main thread at 99 percent). A CPU profile puts most of it in `drawImage` and compositing (six full-resolution canvas operations per frame), not the JavaScript field loop.
Answer: Try the cheap, look-preserving fix first: cap at 30 fps and reuse the two `ImageData` buffers. Keep it only if it measurably helps. (Result: it did not. On this VM a frame takes about 78 ms, so the loop was already below 30 fps and the cap changed nothing; the change was reverted.) Making it cheaper needs a design change (fewer or smaller layers) that this pass should not make unattended. Record it as the largest open item with the profile and check it on a real GPU device.

---

**Q7. Where is the server time on the app pages?**
`/tracker` and `/graph` took 1.7 s and 2.3 s to render for the stress account, the dashboard 0.28 s.
Answer: Read the queries before touching anything. The tracker and graph load whole tables on purpose (the tracker is a client store with optimistic edits); the Problem limit keeps a Free account small, and a Pro account with thousands of attempts is the rare case. Only fix what is a clear waste: duplicate round trips, columns the page never uses, or `select` calls whose rows are discarded. A bigger redesign (pagination, virtualization) is out of scope for launch and goes in the limitations.

**Q8. The dashboard fetches every attempt with a time just to compute three medians. Worth a migration?**
`loadDashboard` runs `attempts` with `time_taken_min` and the joined difficulty for all rows, in parallel with the rest. At 6000 attempts that is 6000 joined rows.
Answer: Only if it shows in the timings. A new SQL function means a migration and regenerated types, which collide with other open packages. If the extra query is not the slowest of the parallel set it costs nothing in wall time, so leave it and write it down.

**Q9. What about unused dependencies and fonts?**
Answer: Check with a quick import scan: every dependency in `package.json` is used by `src` or scripts (the package asks to "remove unused deps"). Fonts come from the `geist` package through `next/font` (self-hosted, `font-display: swap` built in); nothing to change. Remove a dependency only if the scan shows it is unused.

**Q10. How do we stop this from rotting, and what must not break?**
Answer: Commit the measuring script (`scripts/perf-check.mjs`) and the stress seed (`scripts/seed-perf.ts`) with a short how-to in the spec, so the numbers in the PR can be reproduced. No budget gate in CI yet (Lighthouse is noisy on shared runners). Demo mode must keep working: the demo user has its own read-only client and renders the same pages, so every change touches shared components only and the demo smoke test runs unchanged. The lamp change must not alter `prefers-reduced-motion` behaviour (one still frame, no loop).

## Round 2 (from the measurements)

**Q11. The login page ships the whole browser Supabase client (about 70 KB gzipped) for two click handlers. Worth deferring?**
Answer: Yes. `login-form.tsx` imports `createClient` only to run `signInWithOAuth` or `signInWithPassword` after a click. Load it with a dynamic import on first use, and warm it when the pointer or focus reaches the Google button, so the click is not delayed in practice. If the chunk fails to load, show an error instead of leaving the button stuck on "Redirecting...".

**Q12. What else is on the tracker's critical path that only shows after a click?**
`react-markdown`, `remark-gfm`, `micromark` and the code-block wrapper (about 45 KB gzipped) come in through the reflection preview popover and the problem sheet. Template and pattern pages are mostly Markdown, so they keep it eagerly.
Answer: A `LazyMarkdown` (React `lazy` plus `Suspense`) for the two tracker places; the fallback shows the raw text in the same box so nothing jumps.

**Q13. The tracker took 1.6 s on the server and 4.9 MB of HTML for the stress account. Fix it?**
`max_rows = 1000` means the page only gets the first 1000 attempts of the 6000, and it renders every row (no windowing). Windowing touches keyboard navigation, the add-row flow and scroll-to-row.
Answer: Not in this pass. It is real, but a Free account is limited to 20 Problems and the behaviour only bites Pro users with hundreds. Report the numbers and the 1000-row cap (a correctness issue for users with more than 1000 attempts) as follow-ups.
