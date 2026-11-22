# Performance pass: tickets

Thin slices, one commit each. Spec: [`performance-pass.md`](performance-pass.md).

1. **Measure**: `pnpm seed:perf` (stress account, local stack only) and `scripts/perf-check.mjs` (Lighthouse and server timing, signed in). Done when the baseline table in the spec can be reproduced.
2. **AVIF images**: `images.formats` with AVIF before WebP. Done when the landing screenshot's 1080 w and 1920 w variants are about 40 percent smaller.
3. **Lazy browser client on `/login`**: dynamic import on first use, warmed on pointer or focus, error when it cannot load. Done when `/login` JS drops by the client's size and dev sign-in still works.
4. **Lazy Markdown in the tracker**: `LazyMarkdown` for the reflection preview and the problem sheet. Done when `/tracker` JS drops and the preview still renders.
5. **Client-only graph**: `GraphScreen` wrapper; empty state stays server-rendered; title placeholder while loading. Done when `/graph` server time drops and Lighthouse FCP/LCP do not get worse.
6. **Docs**: this spec, the grill and the PR numbers.

Tried and dropped: 30 fps cap and `ImageData` reuse for the landing lamp (no change here, reverted).
