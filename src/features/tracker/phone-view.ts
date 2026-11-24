/**
 * Below `sm` the Tracker shows a list of its Problems, or the grid when Table is chosen; from `sm`
 * up it always shows the grid. The default comes from CSS alone, so the first frame is right.
 */
export type PhoneView = "list" | "table";

export function phoneViewClasses(view: PhoneView): { list: string; table: string } {
  return view === "list"
    ? { list: "sm:hidden", table: "max-sm:hidden" }
    : { list: "hidden", table: "" };
}

/** Below `sm` (tokens.css), where attempts are logged in the Log sheet instead of the grid. */
export function isPhone(): boolean {
  return typeof window !== "undefined" && !window.matchMedia("(min-width: 40rem)").matches;
}
