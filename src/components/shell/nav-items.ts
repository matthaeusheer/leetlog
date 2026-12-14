import {
  BookOpen,
  LayoutGrid,
  Library,
  Lightbulb,
  type LucideIcon,
  Share2,
  Table2,
  Target,
} from "lucide-react";

export type NavItem = {
  href: string;
  label: string;
  icon: LucideIcon;
  key: string;
  /** Prefetch the page's data (not just its shell) once the browser is idle. */
  warm: boolean;
  /** Only for Assessment users. */
  assessment?: boolean;
};

export const NAV_ITEMS: NavItem[] = [
  { href: "/", label: "Dashboard", icon: LayoutGrid, key: "d", warm: true },
  { href: "/tracker", label: "Tracker", icon: Table2, key: "t", warm: true },
  { href: "/templates", label: "Templates", icon: BookOpen, key: "e", warm: true },
  { href: "/patterns", label: "Patterns", icon: Lightbulb, key: "p", warm: true },
  { href: "/graph", label: "Graph", icon: Share2, key: "g", warm: false },
  { href: "/goal", label: "Goal", icon: Target, key: "o", warm: false, assessment: true },
  { href: "/library", label: "Library", icon: Library, key: "l", warm: false },
];

/** The nav items this user sees: Goal only for Assessment users. */
export function navItems(assessmentUser: boolean): NavItem[] {
  return NAV_ITEMS.filter((item) => !item.assessment || assessmentUser);
}

export function isActive(pathname: string, href: string) {
  return href === "/" ? pathname === "/" : pathname === href || pathname.startsWith(`${href}/`);
}

/** What the rail's tooltip says about an item's `g` + key shortcut (`useGoShortcuts`). */
export function goShortcut(item: NavItem) {
  return {
    label: `Go to ${item.label}`,
    keys: ["G", item.key.toUpperCase()],
  };
}
