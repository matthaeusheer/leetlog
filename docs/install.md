# Install the app

From the browser, no app store ([ADR 0017](adr/0017-installed-app-without-service-worker.md)).

| Platform | Steps |
|---|---|
| iPhone / iPad, Safari | Share → Add to Home Screen |
| Android, Chrome | ⋮ menu → Install app |
| Desktop, Chrome / Edge | Install icon in the address bar |
| macOS, Safari | File → Add to Dock |

- Test environment (`test.leetlog.dev`) and Production (`leetlog.dev`) install separately: **LeetLog Test** (red tile) and **LeetLog**.
- No offline mode: no service worker.
