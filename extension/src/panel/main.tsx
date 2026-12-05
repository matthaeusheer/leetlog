import { createRoot } from "react-dom/client";
import { readFacts, readPrefill } from "./log-form";
import { reportHeight } from "./page-height";
import { Panel, type PanelMode } from "./panel";

// Light or dark like the system, following it live (before the first paint: not deferred).
const dark = window.matchMedia("(prefers-color-scheme: dark)");
const applyTheme = () => document.documentElement.classList.toggle("dark", dark.matches);
applyTheme();
dark.addEventListener("change", applyTheme);

const params = new URLSearchParams(window.location.search);
const mode: PanelMode = params.get("mode") === "page" ? "page" : "popup";
document.documentElement.dataset.mode = mode;

/** JSON handed in by the content script (`?facts=`, `?prefill=`), checked by `read`; null if malformed. */
function jsonParam<T>(name: string, read: (value: unknown) => T | null): T | null {
  const raw = params.get(name);
  if (!raw) return null;
  try {
    return read(JSON.parse(raw));
  } catch {
    return null;
  }
}

const facts = jsonParam("facts", readFacts);
const prefill = jsonParam("prefill", readPrefill);

document.addEventListener("DOMContentLoaded", () => {
  const root = document.getElementById("root");
  if (!root) return;
  createRoot(root).render(<Panel mode={mode} opened={facts ? { facts, prefill } : null} />);
  if (mode === "page") reportHeight(root);
});
