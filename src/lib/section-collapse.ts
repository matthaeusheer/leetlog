/**
 * Which Topic sections of a list page are open: a default for every section plus the sections
 * toggled away from it, so a Topic added after "Collapse all" arrives collapsed too.
 */
export type SectionCollapse = { collapsed: boolean; except: string[] };

export const ALL_OPEN: SectionCollapse = { collapsed: false, except: [] };
const ALL_CLOSED: SectionCollapse = { collapsed: true, except: [] };

export function isOpen(state: SectionCollapse, key: string): boolean {
  return state.collapsed === state.except.includes(key);
}

export function anyOpen(state: SectionCollapse, keys: string[]): boolean {
  return keys.some((key) => isOpen(state, key));
}

/**
 * One section's own toggle. Toggles of sections no longer in `keys` are dropped, and once every
 * section is away from the default the default flips, so all closed by hand is "Collapse all".
 */
export function toggleSection(
  state: SectionCollapse,
  key: string,
  keys: string[],
): SectionCollapse {
  const except = state.except.filter((item) => item !== key && keys.includes(item));
  if (state.except.includes(key) === false) except.push(key);
  if (keys.length > 0 && keys.every((item) => except.includes(item)))
    return { collapsed: !state.collapsed, except: [] };
  return { collapsed: state.collapsed, except };
}

/** "Collapse all" while any section is open, else "Expand all". */
export function toggleAll(state: SectionCollapse, keys: string[]): SectionCollapse {
  return anyOpen(state, keys) ? ALL_CLOSED : ALL_OPEN;
}

/** The list pages with Topic sections; each remembers its own. */
export type SectionPage = "templates" | "patterns" | "library";

/** Kept per browser in a cookie, so the page renders the right sections on the server. */
export const sectionCollapseCookieName = (page: SectionPage) => `sections-${page}`;

const SECTION_KEY = /^[a-z0-9-]+$/i;
/** 100 Topic ids stay under the 4 KB a browser keeps of a cookie. */
const MAX_KEYS = 100;

/** `e` or `c` (every section open or closed), then the toggled keys: `c.<id>.<id>`. */
export function serializeSectionCollapse(state: SectionCollapse): string {
  return [state.collapsed ? "c" : "e", ...state.except].join(".");
}

export function parseSectionCollapse(raw: string | undefined): SectionCollapse {
  const [mode, ...except] = (raw ?? "").split(".");
  if ((mode !== "c" && mode !== "e") || except.length > MAX_KEYS) return ALL_OPEN;
  if (!except.every((key) => SECTION_KEY.test(key))) return ALL_OPEN;
  return { collapsed: mode === "c", except };
}

/** The `document.cookie` assignment that remembers the state for a year, sent to that page only. */
export function sectionCollapseCookie(page: SectionPage, state: SectionCollapse): string {
  return `${sectionCollapseCookieName(page)}=${serializeSectionCollapse(state)}; path=/${page}; max-age=31536000; samesite=lax`;
}
