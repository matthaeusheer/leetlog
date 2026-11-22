"use client";

import { Search } from "lucide-react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useState } from "react";
import { Kbd } from "@/components/ui/kbd";
import { Tooltip } from "@/components/ui/tooltip";
import { cn } from "@/lib/cn";
import { useCommandPalette } from "./command-palette";
import { isActive, NAV_ITEMS, type NavItem } from "./nav-items";
import { useGoShortcuts } from "./shortcuts";
import { ThemeToggle } from "./theme";
import { Wordmark } from "./wordmark";

/** Idle delay before the data of the main pages is prefetched, so first paint is never competing. */
const WARM_DELAY_MS = 1500;

/**
 * A sidebar link that prefetches its page's data, not just its shell: for the main pages once
 * the browser is idle (`warm`), for any page the moment the pointer or focus arrives. Next
 * re-prefetches on hover when the cached copy has gone stale.
 */
function NavLink({ item, active, warm }: { item: NavItem; active: boolean; warm: boolean }) {
  const [intent, setIntent] = useState(false);
  return (
    <Link
      href={item.href}
      prefetch={intent || (warm && item.warm) ? true : null}
      onPointerEnter={() => setIntent(true)}
      onFocus={() => setIntent(true)}
      onTouchStart={() => setIntent(true)}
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
}

/** Left vertical nav: 220px, icon-only below 1024px. */
export function Nav({ userMenu }: { userMenu?: React.ReactNode }) {
  const pathname = usePathname();
  const palette = useCommandPalette();
  useGoShortcuts();
  const [warm, setWarm] = useState(false);
  useEffect(() => {
    const timer = window.setTimeout(() => setWarm(true), WARM_DELAY_MS);
    return () => window.clearTimeout(timer);
  }, []);

  return (
    <nav
      aria-label="Main"
      className="sticky top-0 flex h-viewport w-nav-collapsed shrink-0 flex-col gap-1 border-gray-6 border-r bg-gray-2 px-2 py-3 lg:w-nav"
    >
      <Link
        href="/home"
        className="flex h-10 items-center gap-2 px-2 font-semibold text-16 text-gray-12 tracking-tight"
      >
        <Wordmark className="size-6" />
        <span className="hidden lg:inline">LeetLog</span>
      </Link>

      <button
        type="button"
        onClick={palette.open}
        className="mt-2 mb-2 flex h-8 items-center gap-2 rounded-control border border-gray-6 bg-gray-1 px-2 text-13 text-gray-10 transition-colors duration-150 ease-out hover:border-gray-7 hover:text-gray-11"
      >
        <Search className="size-4 shrink-0" strokeWidth={1.5} />
        <span className="max-lg:sr-only">Search</span>
        <span aria-hidden="true" className="ml-auto hidden gap-1 lg:flex">
          <Kbd>⌘</Kbd>
          <Kbd>K</Kbd>
        </span>
      </button>

      {NAV_ITEMS.map((item) => {
        const active = isActive(pathname, item.href);
        const link = <NavLink key={item.href} item={item} active={active} warm={warm} />;
        return (
          <div key={item.href} className="lg:contents">
            <div className="lg:hidden">
              <Tooltip content={item.label} side="right">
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
