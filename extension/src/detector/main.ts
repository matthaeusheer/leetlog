/**
 * Runs in the problem page's own JavaScript world (manifest `world: "MAIN"`, `document_start`):
 * wraps `fetch` and `XMLHttpRequest` to read the submit calls, and posts each judged submit (a
 * Submission) to the content script. On neetcode.io it also hands the content script the
 * Firebase token the page's own API calls carry (the Import, #513), never storing it. The page's
 * calls behave exactly as before: the wrappers return the original results, read clones, and
 * swallow their own errors.
 */
import { bearerToken } from "../import/neetcode-token";
import { siteOfOrigin } from "../sites";
import { createDetector, type Judged, parseJson as parse } from "./submissions";

const site = siteOfOrigin(location.origin);

function report(judged: Judged | null) {
  if (!judged) return;
  window.postMessage(
    {
      source: "leetlog-detector",
      type: "submission",
      site: judged.site,
      slug: judged.slug,
      submission: judged.submission,
    },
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

/** The token the page's NeetCode API calls carry: to the content script when new or asked for. */
let token: string | null = null;
const postToken = () => {
  if (token)
    window.postMessage(
      { source: "leetlog-detector", type: "neetcode-token", token },
      location.origin,
    );
};
function sawToken(url: string | null, headers: unknown) {
  if (site !== "neetcode" || !url) return;
  const seen = bearerToken(url, headers);
  if (!seen || seen === token) return;
  token = seen;
  postToken();
}
if (site === "neetcode") {
  window.addEventListener("message", (event) => {
    try {
      if (event.source !== window || event.origin !== location.origin) return;
      const data: unknown = event.data;
      if (typeof data !== "object" || data === null) return;
      const { source, type } = data as Record<string, unknown>;
      if (source === "leetlog-content" && type === "neetcode-token") postToken();
    } catch {}
  });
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
      sawToken(url, init?.headers);
      if (input instanceof Request) sawToken(url, input.headers);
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
  const opened = new WeakMap<XMLHttpRequest, string>();
  const { open, send, setRequestHeader } = XMLHttpRequest.prototype;
  XMLHttpRequest.prototype.open = function (
    this: XMLHttpRequest,
    ...args: Parameters<typeof open>
  ) {
    try {
      const url = absolute(args[1]);
      if (url) opened.set(this, url);
      if (url && detector.wants(url)) calls.set(this, url);
      else calls.delete(this);
    } catch {}
    return (open as (...a: unknown[]) => void).apply(this, args);
  } as typeof open;
  XMLHttpRequest.prototype.setRequestHeader = function (
    this: XMLHttpRequest,
    ...args: Parameters<typeof setRequestHeader>
  ) {
    try {
      sawToken(opened.get(this) ?? null, [args]);
    } catch {}
    return setRequestHeader.apply(this, args);
  };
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
