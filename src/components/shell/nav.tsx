"use client";

import { Search } from "lucide-react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { Kbd } from "@/components/ui/kbd";
import { Tooltip } from "@/components/ui/tooltip";
import { cn } from "@/lib/cn";
import { useCommandPalette } from "./command-palette";
import { isActive, NAV_ITEMS } from "./nav-items";
import { useGoShortcuts } from "./shortcuts";
import { ThemeToggle } from "./theme";

/** Right-side vertical nav: 220px, icon-only below 1024px. */
export function Nav({ userMenu }: { userMenu?: React.ReactNode }) {
  const pathname = usePathname();
  const palette = useCommandPalette();
  useGoShortcuts();

  return (
    <nav
      aria-label="Main"
      className="sticky top-0 flex h-dvh w-nav-collapsed shrink-0 flex-col gap-1 border-gray-6 border-l bg-gray-2 px-2 py-3 lg:w-nav"
    >
      <Link
        href="/"
        className="flex h-8 items-center gap-2 px-2 font-semibold text-14 text-gray-12 tracking-tight"
      >
        <Wordmark />
        <span className="hidden lg:inline">LeetLog</span>
      </Link>

      <button
        type="button"
        onClick={palette.open}
        className="mt-2 mb-2 flex h-8 items-center gap-2 rounded-control border border-gray-6 bg-gray-1 px-2 text-13 text-gray-10 transition-colors duration-150 ease-out hover:border-gray-7 hover:text-gray-11"
        aria-label="Search (⌘K)"
      >
        <Search className="size-4 shrink-0" strokeWidth={1.5} />
        <span className="hidden lg:inline">Search</span>
        <span className="ml-auto hidden gap-1 lg:flex">
          <Kbd>⌘</Kbd>
          <Kbd>K</Kbd>
        </span>
      </button>

      {NAV_ITEMS.map((item) => {
        const active = isActive(pathname, item.href);
        const link = (
          <Link
            key={item.href}
            href={item.href}
            aria-current={active ? "page" : undefined}
            className={cn(
              "group flex h-8 items-center gap-2 rounded-control px-2 text-14 transition-colors duration-150 ease-out",
              active
                ? "bg-gray-5 font-medium text-gray-12"
                : "text-gray-11 hover:bg-gray-4 hover:text-gray-12",
            )}
          >
            <item.icon className="size-4 shrink-0" strokeWidth={1.5} />
            <span className="hidden lg:inline">{item.label}</span>
            <span className="ml-auto hidden gap-1 opacity-0 transition-opacity duration-150 group-hover:opacity-100 lg:flex">
              <Kbd>g</Kbd>
              <Kbd>{item.key}</Kbd>
            </span>
          </Link>
        );
        return (
          <div key={item.href} className="lg:contents">
            <div className="lg:hidden">
              <Tooltip content={item.label} side="left">
                {link}
              </Tooltip>
            </div>
            <div className="hidden lg:block">{link}</div>
          </div>
        );
      })}

      <div className="mt-auto flex flex-col gap-1 lg:flex-row lg:items-center lg:justify-between">
        {userMenu}
        <ThemeToggle />
      </div>
    </nav>
  );
}

function Wordmark() {
  return (
    <svg viewBox="0 0 16 16" className="size-4 shrink-0" aria-hidden="true">
      <rect x="1" y="1" width="14" height="14" rx="3" fill="var(--gray-12)" />
      <path d="M5 4.5v7h6" stroke="var(--gray-1)" strokeWidth="1.75" fill="none" />
    </svg>
  );
}
