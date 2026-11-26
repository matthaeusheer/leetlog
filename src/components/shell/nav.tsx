"use client";

import { PanelLeftClose, PanelLeftOpen } from "lucide-react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useCallback, useEffect, useRef, useState } from "react";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent } from "@/components/ui/dialog";
import { FirstRunBeam } from "@/components/ui/first-run-beam";
import { Kbd } from "@/components/ui/kbd";
import { Tooltip } from "@/components/ui/tooltip";
import { cn } from "@/lib/cn";
import { useNavHint } from "./first-run-hint";
import { useNavDrawer } from "./nav-drawer";
import { isActive, NAV_ITEMS, type NavItem } from "./nav-items";
import { railCookie } from "./rail";
import { useGoShortcuts, useRailShortcut } from "./shortcuts";
import { ThemeToggle } from "./theme";
import { Wordmark } from "./wordmark";

/** Idle delay before the data of the main pages is prefetched, so first paint is never competing. */
const WARM_DELAY_MS = 1500;

/** The nav item the First-run hint points at on the Dashboard. */
const TRACKER = "/tracker";

/**
 * A sidebar link that prefetches its page's data, not just its shell: for the main pages once
 * the browser is idle (`warm`), for any page the moment the pointer or focus arrives. Next
 * re-prefetches on hover when the cached copy has gone stale. `drawer` is the phone drawer's
 * always-labelled, 44px-tall variant. `hint`: the First-run hint's beam.
 */
function NavLink({
  item,
  active,
  warm,
  drawer,
  hint,
  onNavigate,
}: {
  item: NavItem;
  active: boolean;
  warm: boolean;
  drawer?: boolean;
  hint?: boolean;
  onNavigate?: () => void;
}) {
  const [intent, setIntent] = useState(false);
  return (
    <Link
      href={item.href}
      prefetch={intent || (warm && item.warm) ? true : null}
      onPointerEnter={() => setIntent(true)}
      onFocus={() => setIntent(true)}
      onTouchStart={() => setIntent(true)}
      onClick={onNavigate}
      aria-current={active ? "page" : undefined}
      className={cn(
        "group relative flex items-center rounded-control transition-colors duration-150 ease-out",
        drawer ? "h-tap gap-3 px-3 text-15" : "h-8 gap-2 px-2 text-14",
        active
          ? "bg-gray-5 font-medium text-gray-12"
          : "text-gray-11 hover:bg-gray-4 hover:text-gray-12",
      )}
    >
      <item.icon className={drawer ? "size-5 shrink-0" : "size-4 shrink-0"} strokeWidth={1.5} />
      {drawer ? (
        <span>{item.label}</span>
      ) : (
        <>
          <span className="hidden rail-wide:inline">{item.label}</span>
          <span className="ml-auto hidden gap-1 opacity-0 transition-opacity duration-150 group-hover:opacity-100 rail-wide:flex">
            <Kbd>g</Kbd>
            <Kbd>{item.key}</Kbd>
          </span>
        </>
      )}
      {hint ? <FirstRunBeam /> : null}
    </Link>
  );
}

/**
 * The phone nav (below `sm`, where the rail is hidden): a left sheet opened by the menu button in
 * each page's title row. Closes on navigation and Escape, and hands focus back to that button.
 */
function NavDrawer({ account, warm }: { account?: React.ReactNode; warm: boolean }) {
  const pathname = usePathname();
  const drawer = useNavDrawer();
  const hint = useNavHint();
  const setOpen = drawer?.setOpen;
  // Back/forward, or a link inside the account menu: a new page never opens under the drawer.
  // biome-ignore lint/correctness/useExhaustiveDependencies: close on every pathname change
  useEffect(() => setOpen?.(false), [pathname, setOpen]);
  if (!drawer) return null;

  return (
    <Dialog open={drawer.open} onOpenChange={drawer.setOpen}>
      <DialogContent
        side="left"
        title="Menu"
        heading={
          <span className="flex items-center gap-2 font-semibold text-16 tracking-tight">
            <Wordmark className="size-6" />
            LeetLog
          </span>
        }
        onCloseAutoFocus={(event) => {
          event.preventDefault();
          // After a navigation the button that opened the drawer is gone: use the new page's.
          const button = drawer.trigger.current?.isConnected
            ? drawer.trigger.current
            : document.querySelector<HTMLButtonElement>("[data-nav-menu-button]");
          button?.focus();
        }}
      >
        <div className="flex h-full flex-col gap-1 p-2">
          <nav aria-label="Main" className="flex flex-col gap-1">
            {NAV_ITEMS.map((item) => (
              <NavLink
                key={item.href}
                item={item}
                active={isActive(pathname, item.href)}
                warm={warm}
                drawer
                hint={hint && item.href === TRACKER}
                onNavigate={() => drawer.setOpen(false)}
              />
            ))}
          </nav>
          <div className="mt-auto flex flex-col gap-2 pt-4">{account}</div>
        </div>
      </DialogContent>
    </Dialog>
  );
}

/**
 * Left vertical nav: 220px, icon-only below 1024px, a drawer below 640px. From 1024px it collapses
 * to the icon-only rail with its foot button or `[`; `collapsed` is the state the server read from
 * the cookie, so the first frame already has the right width.
 */
export function Nav({
  userMenu,
  drawerUserMenu,
  collapsed: initialCollapsed = false,
}: {
  userMenu?: React.ReactNode;
  /** The account entry for the phone drawer, with its label shown. */
  drawerUserMenu?: React.ReactNode;
  collapsed?: boolean;
}) {
  const pathname = usePathname();
  const hint = useNavHint();
  useGoShortcuts();
  const [collapsed, setCollapsed] = useState(initialCollapsed);
  const toggle = useCallback(() => setCollapsed((was) => !was), []);
  useRailShortcut(toggle);
  // Remember every change (not the state the server already read).
  const remembered = useRef(initialCollapsed);
  useEffect(() => {
    if (collapsed === remembered.current) return;
    remembered.current = collapsed;
    // biome-ignore lint/suspicious/noDocumentCookie: tiny non-sensitive preference cookie
    document.cookie = railCookie(collapsed);
  }, [collapsed]);
  const [warm, setWarm] = useState(false);
  useEffect(() => {
    const timer = window.setTimeout(() => setWarm(true), WARM_DELAY_MS);
    return () => window.clearTimeout(timer);
  }, []);

  const brand = (
    <Link
      href="/home"
      prefetch={false}
      className="flex h-10 items-center gap-2 px-2 font-semibold text-16 text-gray-12 tracking-tight"
    >
      <Wordmark className="size-6" />
      <span className="rail-narrow:sr-only">LeetLog</span>
    </Link>
  );

  return (
    <>
      <nav
        aria-label="Main"
        data-rail={collapsed ? "collapsed" : undefined}
        className="sticky top-0 hidden h-viewport w-nav-collapsed shrink-0 flex-col gap-1 border-gray-6 border-r bg-gray-2 px-2 py-3 sm:flex rail-wide:w-nav"
      >
        {/* Icon-only between sm and lg (or collapsed), so the name moves into a tooltip as for the
            links below. */}
        <div className="rail-wide:hidden">
          <Tooltip content="LeetLog" side="right">
            {brand}
          </Tooltip>
        </div>
        <div className="hidden rail-wide:block">{brand}</div>

        {NAV_ITEMS.map((item) => {
          const active = isActive(pathname, item.href);
          const link = (
            <NavLink
              key={item.href}
              item={item}
              active={active}
              warm={warm}
              hint={hint && item.href === TRACKER}
            />
          );
          return (
            <div key={item.href} className="rail-wide:contents">
              <div className="rail-wide:hidden">
                <Tooltip content={item.label} side="right">
                  {link}
                </Tooltip>
              </div>
              <div className="hidden rail-wide:block">{link}</div>
            </div>
          );
        })}

        <div className="mt-auto flex flex-col gap-1 rail-wide:flex-row rail-wide:items-center">
          {userMenu}
          <ThemeToggle />
          <Tooltip content={collapsed ? "Expand ([)" : "Collapse ([)"} side="right">
            <Button
              variant="ghost"
              size="icon"
              aria-label={collapsed ? "Expand sidebar" : "Collapse sidebar"}
              aria-keyshortcuts="["
              onClick={toggle}
              className="max-lg:hidden"
            >
              {collapsed ? (
                <PanelLeftOpen strokeWidth={1.5} />
              ) : (
                <PanelLeftClose strokeWidth={1.5} />
              )}
            </Button>
          </Tooltip>
        </div>
      </nav>
      <NavDrawer account={drawerUserMenu} warm={warm} />
    </>
  );
}
