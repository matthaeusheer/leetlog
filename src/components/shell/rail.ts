/**
 * The rail's collapsed state from `lg` (icon-only, as between `sm` and `lg`), kept per browser in
 * a cookie so the app layout renders the right width on the server and the first frame never
 * flashes the other one. Expanded unless the cookie says otherwise.
 */
export const RAIL_COOKIE = "rail";
const COLLAPSED = "collapsed";

export function railCollapsed(value: string | undefined): boolean {
  return value === COLLAPSED;
}

/** The `document.cookie` assignment that remembers the state for a year. */
export function railCookie(collapsed: boolean): string {
  return `${RAIL_COOKIE}=${collapsed ? COLLAPSED : "expanded"}; path=/; max-age=31536000; samesite=lax`;
}
