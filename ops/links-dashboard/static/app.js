// LeetLog Links: Ctrl+K search, copy link, bookmark export. No dependencies.

// Progressive fuzzy match: the query's characters appear in order in the text.
// Prefers the longest runs (nicer highlights); if that greedy pass gets stuck,
// falls back to matching one character at a time. Returns [{start, length}] or null.
function findMatches(query, text) {
  return findRuns(query, text) ?? findChars(query, text);
}

function findRuns(query, text) {
  const matches = [];
  let q = 0;
  let t = 0;
  while (q < query.length) {
    let found = -1;
    let length = 0;
    for (let len = query.length - q; len > 0; len--) {
      found = text.indexOf(query.substring(q, q + len), t);
      if (found !== -1) {
        length = len;
        break;
      }
    }
    if (found === -1) return null;
    matches.push({ start: found, length });
    q += length;
    t = found + length;
  }
  return matches;
}

function findChars(query, text) {
  const matches = [];
  let t = 0;
  for (const char of query) {
    const found = text.indexOf(char, t);
    if (found === -1) return null;
    matches.push({ start: found, length: 1 });
    t = found + 1;
  }
  return matches;
}

// The element's text before any highlighting.
function originalText(element) {
  return (element.dataset.original ?? element.textContent).trim();
}

// Replaces an element's content with its original text, wrapping matches in <mark>.
// Built from text nodes only, so link names are never parsed as HTML.
function renderHighlight(element, matches) {
  const text = element.dataset.original;
  const parts = [];
  let last = 0;
  for (const { start, length } of matches || []) {
    parts.push(document.createTextNode(text.substring(last, start)));
    const mark = document.createElement("mark");
    mark.textContent = text.substring(start, start + length);
    parts.push(mark);
    last = start + length;
  }
  parts.push(document.createTextNode(text.substring(last)));
  element.replaceChildren(...parts);
}

function matchElement(element, query) {
  if (element.dataset.original === undefined) element.dataset.original = element.textContent;
  const matches = query ? findMatches(query, element.dataset.original.toLowerCase()) : null;
  renderHighlight(element, matches);
  return matches !== null;
}

function search(query) {
  const q = query.trim().toLowerCase();
  let visibleTiles = 0;
  for (const tile of document.querySelectorAll("[data-tile]")) {
    const titleMatches = matchElement(tile.querySelector("h2"), q);
    let visibleRows = 0;
    for (const row of tile.querySelectorAll("[data-row]")) {
      const rowMatches = matchElement(row.querySelector("[data-search-text]"), q);
      const show = !q || titleMatches || rowMatches;
      row.hidden = !show;
      if (show) visibleRows++;
    }
    tile.hidden = visibleRows === 0;
    if (!tile.hidden) visibleTiles++;
  }
  document.getElementById("no-results").hidden = visibleTiles > 0;
}

function announce(message) {
  const status = document.getElementById("status");
  status.textContent = "";
  setTimeout(() => {
    status.textContent = message;
  }, 50);
}

// navigator.clipboard needs a secure context; the dashboard is served over plain
// HTTP on Tailscale, so fall back to a hidden textarea and execCommand.
function fallbackCopy(text) {
  const area = document.createElement("textarea");
  area.value = text;
  area.setAttribute("readonly", "");
  area.style.position = "fixed";
  area.style.left = "-9999px";
  document.body.appendChild(area);
  area.select();
  const ok = document.execCommand("copy");
  area.remove();
  return ok;
}

async function copyText(text) {
  if (navigator.clipboard && window.isSecureContext) {
    try {
      await navigator.clipboard.writeText(text);
      return true;
    } catch {
      // fall through to the fallback
    }
  }
  return fallbackCopy(text);
}

async function onCopy(button) {
  const ok = await copyText(button.dataset.url);
  button.focus();
  if (!ok) {
    announce("Could not copy the link");
    return;
  }
  button.classList.add("copied");
  announce("Link copied");
  setTimeout(() => button.classList.remove("copied"), 1000);
}

function escapeHtml(text) {
  return text
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&#39;");
}

// Netscape bookmark file, one folder per tile, readable by every major browser.
function bookmarksHtml() {
  const lines = [
    "<!DOCTYPE NETSCAPE-Bookmark-file-1>",
    '<META HTTP-EQUIV="Content-Type" CONTENT="text/html; charset=UTF-8">',
    "<TITLE>LeetLog Links</TITLE>",
    "<H1>LeetLog Links</H1>",
    "<DL><p>",
  ];
  for (const tile of document.querySelectorAll("[data-tile]")) {
    const title = originalText(tile.querySelector("h2"));
    lines.push(`    <DT><H3>${escapeHtml(title)}</H3>`, "    <DL><p>");
    for (const row of tile.querySelectorAll("[data-row]")) {
      const label = originalText(row.querySelector("[data-search-text]"));
      const url = row.querySelector("a").getAttribute("href");
      lines.push(`        <DT><A HREF="${escapeHtml(url)}">${escapeHtml(label)}</A>`);
    }
    lines.push("    </DL><p>");
  }
  lines.push("</DL><p>", "");
  return lines.join("\n");
}

function exportBookmarks() {
  const blob = new Blob([bookmarksHtml()], { type: "text/html" });
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = "leetlog-links-bookmarks.html";
  document.body.appendChild(link);
  link.click();
  link.remove();
  URL.revokeObjectURL(url);
}

document.addEventListener("DOMContentLoaded", () => {
  const input = document.getElementById("search");

  input.addEventListener("input", () => search(input.value));

  document.addEventListener("keydown", (event) => {
    if ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === "k") {
      event.preventDefault();
      input.focus();
      input.select();
    } else if (event.key === "Escape" && document.activeElement === input) {
      input.value = "";
      search("");
      input.blur();
    }
  });

  for (const button of document.querySelectorAll("button.copy")) {
    button.addEventListener("click", () => onCopy(button));
  }

  document.getElementById("export-bookmarks").addEventListener("click", exportBookmarks);
});
