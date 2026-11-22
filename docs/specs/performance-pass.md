# Performance pass

Launch checklist item: "Lighthouse on `/home` and the dashboard; check image sizes and bundle size". Decisions come from [`performance-pass-grill.md`](performance-pass-grill.md); the work is split in [`performance-pass-tickets.md`](performance-pass-tickets.md).

## How it is measured

`pnpm seed:perf` creates `perf@leetlog.test` (Lifetime) with 600 Problems, 6000 attempts, 40 templates, 40 patterns and 800 links, on the local stack only. Then, against a production build:

```
pnpm build && pnpm start -p 3210
CHROME_PATH=<chromium> node scripts/perf-check.mjs http://localhost:3210 [--runs 3] [--only /graph,/tracker] [--json out.json]
```

The script signs in over HTTP, loads the session cookies into a fresh Chromium for each run (cold cache), runs Lighthouse 13 (mobile preset, simulated throttling) and also times the server response (median of 6) and the HTML size. Needs `NEXT_PUBLIC_SUPABASE_*` in the environment and `ALLOWED_EMAILS` empty (or containing the perf user).

Numbers are only comparable on the same machine: this VM is ARM with software canvas rendering, so absolute scores are pessimistic.

## Findings

| Item | Finding | Action |
| --- | --- | --- |
| Landing screenshot | Already `next/image` with `sizes`, preload and WebP. | Enable AVIF: 1080 w 48 KB -> 27 KB, 1920 w 97 KB -> 56 KB (about 43 percent less). |
| `shiki` | Already loaded on demand, nine languages, JS regex engine. | None. |
| Fonts | `geist` through `next/font`, self-hosted. | None. |
| Unused dependencies | Every dependency is imported. | None. |
| Command palette | 12 KB gzipped. | None (not worth a loading state). |
| Browser Supabase client on `/login` | About 70 KB gzipped, used by two click handlers. | Load on first use. |
| Markdown on the tracker | About 45 KB gzipped, only for a popover and the problem sheet. | `LazyMarkdown`. |
| Graph page | Server ran the 300-tick layout for HTML nobody needs, then the browser ran it again. | Client-only `GraphView`. |
| Landing lamp | Main thread 99 percent busy while the hero is visible (about 78 ms per frame here), mostly canvas compositing. | A 30 fps cap did not help on this machine and was reverted. Open item. |
| Tracker | 1000 rows rendered at once (4.9 MB HTML, 1.6 s server) for the stress account. | Not in this pass. |

## Results

Median of 2 Lighthouse runs (3 for the final `/graph` row), same machine, same data. JS and transfer are kilobytes over the wire, cold cache.

| Page | JS before -> after | Transfer before -> after | Server before -> after | Score before -> after |
| --- | --- | --- | --- | --- |
| `/login` | 244 -> 177 | 400 -> 332 | 23 -> 25 ms | 70 -> 70 |
| `/tracker` (stress) | 286 -> 239 | 684 -> 636 | 1584 -> 1967 ms (noise, no query change) | 48 -> 49 |
| `/graph` (stress) | 210 -> 212 | 539 -> 522 | 2325 -> 244 ms (HTML 559 -> 477 KB) | 66 -> 67 |
| `/home` | 181 -> 181 | 377 -> 363 | 50 -> 68 ms | 69 -> 69 |
| `/` (dashboard), `/templates`, `/patterns` | unchanged | unchanged | unchanged | within noise |

TBT is not a usable signal here: on `/home` and `/login` the lamp keeps the main thread busy for minutes so Lighthouse gives up ("page loaded too slowly"), and `/tracker` and `/graph` vary run to run. The deterministic numbers are the bytes and the server time.

## Behaviour that must not change

- Demo mode: the demo viewer renders the same pages; nothing here touches viewer selection, actions or the read-only guards.
- Sign-in: Google and the local dev sign-in still work; a chunk that fails to load shows an error and re-enables the buttons.
- Reduced motion and the lamp: untouched.
- The graph's empty state still renders on the server.

## Out of scope and open

- The lamp's per-frame cost needs a design decision (fewer or smaller layers) and a check on a GPU device.
- Tracker windowing, and the PostgREST `max_rows = 1000` cap, which silently truncates the tracker, graph and dashboard timings for accounts with more than 1000 attempts.
- No Lighthouse gate in CI: scores are too noisy on shared runners.
