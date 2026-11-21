import { BookOpen, LayoutGrid, Lightbulb, type LucideIcon, Share2, Table2 } from "lucide-react";

export type NavItem = { href: string; label: string; icon: LucideIcon; key: string };

export const NAV_ITEMS: NavItem[] = [
  { href: "/", label: "Dashboard", icon: LayoutGrid, key: "d" },
  { href: "/tracker", label: "Tracker", icon: Table2, key: "t" },
  { href: "/templates", label: "Templates", icon: BookOpen, key: "e" },
  { href: "/patterns", label: "Patterns", icon: Lightbulb, key: "p" },
  { href: "/graph", label: "Graph", icon: Share2, key: "g" },
];

export function isActive(pathname: string, href: string) {
  return href === "/" ? pathname === "/" : pathname === href || pathname.startsWith(`${href}/`);
}
