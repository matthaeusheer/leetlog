# Initial load through a port forward

Review feedback: "everything seems to load forever; the stylesheet is pending, `ws://localhost:3000/_next/` is pending; after clicking around it got faster." Set-up: browser on a laptop, VS Code SSH port forward, `next dev` on the VM, restarted under open tabs.

## In short

- **Proven:** `next dev` serving many tabs at once, cold or after a restart, takes 20 to 30 s per tab on this VM. Most of that is the single dev process compiling routes, not the network. A production build serves the same tabs in 3 to 4 s.
- **Proven, but only against a proxy built to do it:** a forward that loses the server's close leaves the browser waiting forever, and each page left frees one connection.
- **Inferred:** that the VS Code forward lost closes, from the dev server's sockets an hour after the report.
- **Not isolated:** the six-connections-per-host limit. It fits the timings, but I could not change it in the browser to test it.
- **What changes for you:** `pnpm demo:serve` gives you a different server, a production build, to review on. It does **not** make `next dev` behave behind a lossy forward. See [What to expect](#what-to-expect).

## How it was measured

A TCP proxy stands in for the forward:

- 80 ms round trip
- 4 round trips to open a connection
- 500 KB/s shared by all connections
- optionally a lossy close, where the server's close never reaches the browser

The browser is headless Chromium, signed in as Peter Pro. Each scenario is one run, sometimes on a busy VM, so compare rows rather than absolute numbers.

The real SSH path to your laptop showed 50 to 98 ms and retransmitted segments at the time. The 500 KB/s comes from its reported delivery rate, which is not a capacity measurement.

## next dev, many tabs

| `next dev`, 8 tabs, cold | 1st to 6th document | 7th and 8th | usable |
| --- | --- | --- | --- |
| no proxy cost (0 ms, unlimited) | 16 s | 22 s | 19 to 23 s |
| 80 ms, unlimited bandwidth | 21 s | 25 to 27 s | 25 to 31 s |
| 80 ms, 500 KB/s | 21 s | 26 s | 25 to 31 s |
| one tab alone, 80 ms, 500 KB/s | 8 s | - | 12 s |

Other scenarios at 80 ms and 500 KB/s:

- **Warm reload, 8 tabs:** stylesheet after 7 to 8 s, usable after 9 to 12 s.
- **Restart under 8 open tabs, nobody touching anything:** every tab reloads itself, and the load event comes after 14 to 18 s.
- **Production build, same 8 tabs:** usable after 3.2 to 4.0 s on the first load and 1.4 to 1.9 s on a reload. A restart does not reload the tabs.

What this shows:

- **The link is not the bottleneck.** All 8 cold tabs together transferred 3.2 to 3.8 MB compressed, since the shared dev chunks are fetched once and revalidated. At 500 KB/s that is about 7 s spread across the load. Removing bandwidth and latency entirely still left 19 to 23 s.
- **The dev process is the bottleneck.** One process compiles and renders eight routes at once: one tab alone took 12 s, eight together about 20 to 30 s. After a restart the dev client reloads every open tab at the same moment, which brings back the same load.
- **The connection limit fits, but is not proven.** The browser allows six connections per host across all tabs. The 7th and 8th documents started 4 to 6 s after the first six, which fits that limit. Compile order could also explain it, and the limit cannot be changed in Chromium to test it.

## Dead connections

| One tab, idle, then open another page (production build) | Next's 5 s keep-alive | demo:serve (10 min keep-alive) |
| --- | --- | --- |
| proxy passes closes on, idle 8 s | 0.8 s | - |
| proxy drops the server's close, idle 8 s | never (25 s timeout, 3 of 3 pages) | 0.3 to 0.7 s |
| same, idle 90 s | - | 0.5 s, no connection closed by the server |
| same, idle 330 s | - | 1.1 s, no connection closed by the server (Chromium had closed 2 idle ones itself) |

The proxy here was built to drop closes, so the table proves the mechanism, not that VS Code did it. When a forward loses the server's close, the browser keeps sending requests into dead connections: no error, pending forever. Leaving a page drops its connection, so each click repairs one, which matches "clicking around made it faster".

The evidence for VS Code is indirect. An hour after the report, the dev server on :3000 still held 18 open websockets. That is as many as pages had been loaded since its restart, and only 2 of them answered. So closes were being lost from the browser towards the server, or there really were 18 tabs. The server-to-browser direction cannot be seen from the VM.

Node's 60 s `headersTimeout` did not close idle connections early: none were closed at 90 s or 330 s.

## What it was not

- **The websocket.** It does not take one of the six connections (the peak was 6 plus one per tab), and dev tools list any open websocket as pending.
- **A prefetch storm in dev.** `next/link` does not prefetch in dev.
- **A 355 KB landing page.** That is the dev figure, mostly React's debug payload. Production sent 91 KB, 13 KB compressed.
- **Prefetching at hydration.** Removing it was tried and measured: 10 to 13 early requests became 0 to 1, but clicks were not faster (Tracker 624 to 639 ms; Templates 346 to 248 ms right away, but 356 to 452 ms after 600 ms) and the page frame appeared 100 ms later. It was put back.

## What to expect

- **Reviewing from another device (Tailscale):** `pnpm demo:serve --port <p> --tailnet <ip>`. It listens on that address and points the browser's Supabase sign-in there too: `127.0.0.1:55321` in a laptop's or phone's browser is that device, not the VM. Only Tailscale addresses (100.64.0.0/10) are accepted.
- **Reviewing:** use `pnpm demo:serve` (README). On a production build there is no compiling on request and no reload of every tab on a restart. The 10 minute keep-alive means a forward that drops the server's close cannot strand idle connections.
- **Still possible on demo:serve:** connections cut by its own restart, a laptop going to sleep or a dropped SSH session can still be lost. If pages hang, reload the tab. If that does not help, close and reopen the forwarded port in VS Code, or reconnect the window.
- **Writing code with `next dev` through the forward:** nothing here changes it. Keep few tabs open, expect the first open of each page to compile, and expect every open tab to reload when the server restarts. If it hangs, use the same steps as above.

## Decisions

- **Reviewers use a production build** (`pnpm demo:serve`); `next dev` stays the tool for changing code.
- **The browser closes first.** demo:serve keeps idle connections open for 10 minutes, longer than Chrome does.
- **Own output** (`.next-demo`, `tsconfig.demo.json`), so it runs beside `next dev`. `next-env.d.ts` is put back after the build, also when it fails or is interrupted. The demo build skips Next's type check, and `pnpm check` runs tsc. `next.config.ts` accepts no other `LEETLOG_DIST_DIR`.
- **Persona login stays local.** The command reads every env file Next would and refuses:
  - a Supabase URL that is not loopback
  - `VERCEL` or `CI`
  - live Stripe keys (`sk_live_`, `rk_live_`)

  It listens on loopback by default; `--host 0.0.0.0` puts persona login on every interface the machine has. The flag is still `NEXT_PUBLIC_DEV_LOGIN` at build time, and `pnpm preflight` still fails on it. No production header or check changed; HSTS is sent but browsers ignore it over plain http.
- **Links to handlers that act are plain links.** A signed-in visitor scrolling to Pricing had `/checkout` prefetched, and that route opens a Stripe session (seen on the production build). A test covers every `<Link>`, including computed targets.
- **No prefetch of pages nobody is about to open:** the sidebar logo (landing page) and the dashboard's goal link.
- **Landing:** one session read from the token instead of three Auth calls (only to choose what to show), and the no-JavaScript lamp as four paths instead of one element per cell.
- **Icons and manifest are cached for a day,** in dev and production alike (checked: the configured header is what both send), because Next re-inserts their links on every navigation.
- No ADR: all of it is easy to reverse.

## After

| | Before | After |
| --- | --- | --- |
| Reviewer, 8 tabs, first load | 25 to 31 s (`next dev`) | 3.2 to 4.0 s (`demo:serve`) |
| Reviewer, 8 tabs, warm reload | 9 to 12 s | 0.6 to 1.7 s |
| Idle, then navigate, close-dropping proxy | never | 0.1 to 1.1 s, idle up to 330 s |
| `/home` production, signed in, warm server time | 163 to 219 ms | 58 to 102 ms |
| `/home` production HTML (compressed) | 91 KB (12.8) | 71 KB (11.1) |
| `/home` dev HTML / warm time | 355 KB / about 620 ms | 332 KB / 438 ms |
| Background requests in the first 1.2 s, Dashboard / Tracker | 13 / 10 | 9 / 8 |
| Icon requests while navigating | revalidated, 117 ms each | from the browser cache |
| Sidebar click latency | - | unchanged |
