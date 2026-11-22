# Initial load through a port forward

Review feedback: "everything seems to load forever; the stylesheet is pending, `ws://localhost:3000/_next/` is pending; after clicking around it got faster." Set-up: browser on a laptop, VS Code SSH port forward, `next dev` on the VM, restarted under open tabs.

## How it was measured

A TCP proxy in front of the app stands in for the forward: 80 ms round trip, 4 round trips to open a connection, 500 KB/s shared by all connections, and optionally a "lossy close" (the server's close never reaches the browser). Headless Chromium, signed in as Peter Pro. The real SSH path to the reviewer's laptop showed 50 to 98 ms and retransmitted segments at the time; 500 KB/s is taken from its reported delivery rate (about 2 to 5 Mbit/s), which is not a capacity measurement. Same VM for everything, so compare rows, not absolute numbers.

## What was reproduced

| 8 tabs at once, 80 ms / 500 KB/s | stylesheet arrives | usable |
| --- | --- | --- |
| `next dev`, cold | 20 to 27 s | 26 to 31 s |
| `next dev`, warm reload | 7 to 8 s | 9 to 12 s |
| `next dev` restarted under the tabs, nobody touches anything | 8 to 13 s | load event 14 to 18 s |
| production build, first load | 2.2 s | 3.4 to 4.0 s |
| production build, warm reload | 0.8 to 1.3 s | 1.4 to 1.9 s |
| production build restarted | tabs do not reload | - |

| One tab, 8 s idle, then open another page (production build) | Next's 5 s keep-alive | 10 min keep-alive |
| --- | --- | --- |
| forward passes closes on | 0.8 s | - |
| forward loses the server's close | never: 25 s timeout on each of 3 pages | 0.7 / 0.4 / 0.3 s |

1. **Cold compile times tabs.** The browser allows six connections to `localhost:3000` across all tabs. After a restart the dev client reloads every open tab at once; their documents hold all six connections until the single dev process has compiled each route, and styles and scripts of the first tab queue behind the rest. Proven.
2. **Dead connections.** If the forward does not pass a close on, the browser keeps using connections that go nowhere: no error, pending forever. Leaving the page drops its connection, so each click repairs one, which is exactly "clicking around made it faster". Proven for a simulated forward. That VS Code's forward did this is **inference**: one hour after the report the dev server still held 18 open websockets, as many as pages had been loaded since its restart, and only 2 of them answered, so closes were being lost in the browser-to-server direction (or there really were 18 tabs). The other direction could not be observed from the VM.

## What it was not

- The websocket does not take one of the six connections (peak was 6 plus one per tab), and dev tools list every open websocket as pending.
- `next/link` does not prefetch in dev, so there is no prefetch storm there.
- The 355 KB landing HTML is a dev figure (React's debug payload); production sent 91 KB, 13 KB compressed.
- Prefetching at hydration is not what slows a click. Removing it was tried: 10 to 13 early requests became 0 to 1, but clicks were not faster (Tracker 624 to 639 ms, Templates 346 to 248 ms right away but 356 to 452 ms after 600 ms) and the page frame appeared 100 ms later. It was put back.

## Decisions

- **Review on a production build**: `pnpm demo:serve` (README). `next dev` stays the tool for changing code.
- **The browser closes first**: demo:serve keeps idle connections 10 minutes, longer than Chrome does, so a lossy forward cannot leave dead ones behind. It cannot help connections that die with a server restart or a dropped SSH session; reload the tab, or restart the forward.
- **Own output** (`.next-demo`, `tsconfig.demo.json`); `next-env.d.ts` is put back after the build. It can run beside `next dev`.
- **Persona login stays local**: the command refuses a Supabase URL that is not loopback, `VERCEL`, `CI` and live Stripe keys, and listens on loopback by default. The flag is still `NEXT_PUBLIC_DEV_LOGIN` at build time and `pnpm preflight` still fails on it. No production header or check changed; HSTS is sent but browsers ignore it over plain http.
- **Links to handlers that act are plain links.** A signed-in visitor scrolling to Pricing had `/checkout` prefetched, which opens Stripe sessions (seen on the production build; a test guards static links).
- **No prefetch of pages nobody is about to open**: the sidebar logo (landing page) and the goal link on the dashboard.
- **Landing**: one session read from the token instead of three Auth calls (display only), and the no-JavaScript lamp as four paths instead of one element per cell.
- **Icons and manifest** are cached for a day; Next re-inserts their links on every navigation.
- No ADR: all of it is easy to reverse.

## After

| | Before | After |
| --- | --- | --- |
| Reviewer, 8 tabs, first load | 26 to 31 s (`next dev`) | 3.2 to 4.0 s (`demo:serve`) |
| Reviewer, 8 tabs, warm reload | 9 to 12 s | 0.6 to 1.7 s |
| Idle, then navigate, lossy forward | never | 0.1 to 0.9 s, 8 steps, 0 dead connections |
| `/home` production, signed in, warm server time | 163 to 219 ms | 58 to 102 ms |
| `/home` production HTML (compressed) | 91 KB (12.8) | 71 KB (11.1) |
| `/home` dev HTML / warm time | 355 KB / about 620 ms | 332 KB / 438 ms |
| Background requests in the first 1.2 s, Dashboard / Tracker | 13 / 10 | 9 / 8 |
| Icon requests while navigating | revalidated, 117 ms each | from the browser cache |
| Sidebar click latency | - | unchanged |
