/**
 * Runs in the problem page's own JavaScript world (manifest `world: "MAIN"`, `document_start`):
 * wraps `fetch` and `XMLHttpRequest` to read the submit answers, and posts an Accepted
 * submission to the content script. The page's calls behave exactly as before: the wrappers
 * return the original results, read clones, and swallow their own errors.
 */
import type { ProblemSite } from "@/lib/extension/problem-facts";
import { type Accepted, createDetector } from "./submissions";

const site: ProblemSite | null =
  location.hostname === "leetcode.com"
    ? "leetcode"
    : location.hostname === "neetcode.io"
      ? "neetcode"
      : null;

function parse(text: string): unknown {
  try {
    return JSON.parse(text);
  } catch {
    return null;
  }
}

function report(accepted: Accepted | null) {
  if (!accepted) return;
  window.postMessage(
    { source: "leetlog-detector", type: "accepted", site: accepted.site, slug: accepted.slug },
    location.origin,
  );
}

function absolute(url: string | URL): string | null {
  try {
    return new URL(url, location.href).href;
  } catch {
    return null;
  }
}

if (site) {
  const detector = createDetector(site);
  const observe = (url: string, requestBody: unknown, response: unknown) => {
    try {
      report(detector.observe({ url, requestBody, response, pathname: location.pathname }));
    } catch {}
  };

  const originalFetch = window.fetch;
  window.fetch = function fetch(this: unknown, ...args: Parameters<typeof originalFetch>) {
    let url: string | null = null;
    let requestBody: Promise<unknown> = Promise.resolve(null);
    try {
      const [input, init] = args;
      const raw = input instanceof Request ? input.url : input;
      url = absolute(raw);
      if (url && !detector.wants(url)) url = null;
      else if (url) {
        if (typeof init?.body === "string") requestBody = Promise.resolve(init.body);
        else if (input instanceof Request && !input.bodyUsed && init?.body === undefined)
          requestBody = input
            .clone()
            .text()
            .catch(() => null);
      }
    } catch {
      url = null;
    }
    const result = originalFetch.apply(this, args);
    if (url) {
      const seen = url;
      result.then(
        (response) => {
          try {
            Promise.all([requestBody, response.clone().text()])
              .then(([body, text]) => observe(seen, body, parse(text)))
              .catch(() => {});
          } catch {}
        },
        () => {},
      );
    }
    return result;
  };

  const calls = new WeakMap<XMLHttpRequest, string>();
  const { open, send } = XMLHttpRequest.prototype;
  XMLHttpRequest.prototype.open = function (
    this: XMLHttpRequest,
    ...args: Parameters<typeof open>
  ) {
    try {
      const url = absolute(args[1]);
      if (url && detector.wants(url)) calls.set(this, url);
      else calls.delete(this);
    } catch {}
    return (open as (...a: unknown[]) => void).apply(this, args);
  } as typeof open;
  XMLHttpRequest.prototype.send = function (
    this: XMLHttpRequest,
    ...args: Parameters<typeof send>
  ) {
    try {
      const url = calls.get(this);
      if (url) {
        const body = args[0];
        this.addEventListener("loadend", () => {
          try {
            const response =
              this.responseType === "" || this.responseType === "text"
                ? parse(this.responseText)
                : this.responseType === "json"
                  ? this.response
                  : null;
            observe(url, typeof body === "string" ? body : null, response);
          } catch {}
        });
      }
    } catch {}
    return send.apply(this, args);
  };
}
