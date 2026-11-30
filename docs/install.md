# Install the app

From the browser, no app store ([ADR 0017](adr/0017-installed-app-without-service-worker.md)). Same steps in the app: Account → Install app (`src/features/account/install-app.tsx`).

| Platform | Steps |
|---|---|
| iPhone / iPad, Safari / Chrome / Brave | Share → Add to Home Screen |
| Android, Chrome / Brave | ⋮ menu → Install app |
| Desktop, Chrome / Edge / Brave | Install icon in the address bar |
| macOS, Safari | File → Add to Dock |

- Test environment (`test.leetlog.dev`) and Production (`leetlog.dev`) install separately: **LeetLog Test** (red tile) and **LeetLog**.
- No offline mode: no service worker.
- Updates arrive on their own; no reinstall.
