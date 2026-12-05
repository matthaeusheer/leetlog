import { createRoot } from "react-dom/client";
import { readFacts } from "./log-form";
import { Panel, type PanelMode } from "./panel";

// Light or dark like the system, following it live (before the first paint: not deferred).
const dark = window.matchMedia("(prefers-color-scheme: dark)");
const applyTheme = () => document.documentElement.classList.toggle("dark", dark.matches);
applyTheme();
dark.addEventListener("change", applyTheme);

const params = new URLSearchParams(window.location.search);
const mode: PanelMode = params.get("mode") === "drawer" ? "drawer" : "popup";
document.documentElement.dataset.mode = mode;

/** A problem handed in (`?facts=<JSON>`): the in-page drawer's (#379). */
function factsParam() {
  const raw = params.get("facts");
  if (!raw) return null;
  try {
    return readFacts(JSON.parse(raw));
  } catch {
    return null;
  }
}

document.addEventListener("DOMContentLoaded", () => {
  const root = document.getElementById("root");
  if (root) createRoot(root).render(<Panel mode={mode} facts={factsParam()} />);
});
