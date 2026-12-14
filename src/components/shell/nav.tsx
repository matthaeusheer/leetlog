"use client";

import { MessageSquare, PanelLeftClose, PanelLeftOpen } from "lucide-react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useCallback, useEffect, useRef, useState } from "react";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent } from "@/components/ui/dialog";
import { Kbd } from "@/components/ui/kbd";
import { Spotlight } from "@/components/ui/spotlight";
import { Tooltip } from "@/components/ui/tooltip";
import { FeedbackDialog } from "@/features/feedback/feedback-dialog";
import { cn } from "@/lib/cn";
import { useNavDrawer } from "./nav-drawer";
import { goShortcut, isActive, type NavItem, navItems } from "./nav-items";
import { railCookie } from "./rail";
import { useGoShortcuts, useRailShortcut } from "./shortcuts";
import { useSpotlight } from "./spotlight";
import { ThemeToggle } from "./theme";
import { Wordmark } from "./wordmark";

/** Idle delay before the data of the main pages is prefetched, so first paint is never competing. */
const WARM_DELAY_MS = 1500;
/** Hover or keyboard focus this long before a rail item names its page and keys. */
const SHORTCUT_TOOLTIP_DELAY_MS = 600;

/** "Go to Tracker  G then T": a rail item's one tooltip, labelled or icon-only. */
function ShortcutHint({ label, keys }: { label: string; keys: string[] }) {
  return (
    <span className="flex items-center gap-2">
      {label}
      <span className="flex items-center gap-1 text-fg-faint">
        {keys.map((key, index) => (
          // biome-ignore lint/suspicious/noArrayIndexKey: a fixed sequence in which G may repeat
          <span key={index} className="contents">
            {index > 0 ? "then" : null}
            <Kbd onTooltip>{key}</Kbd>
          </span>
        ))}
      </span>
    </span>
  );
}

/**
 * A sidebar link that prefetches its page's data, not just its shell: for the main pages once
 * the browser is idle (`warm`), for any page the moment the pointer or focus arrives. Next
 * re-prefetches on hover when the cached copy has gone stale. `drawer` is the phone drawer's
 * always-labelled, 44px-tall variant.
 */
function NavLink({
  item,
  active,
  warm,
  drawer,
  onNavigate,
}: {
  item: NavItem;
  active: boolean;
  warm: boolean;
  drawer?: boolean;
  onNavigate?: () => void;
}) {
  const [intent, setIntent] = useState(false);
  const spotlight = useSpotlight();
  const shortcut = goShortcut(item);
  const link = (
    <Link
      href={item.href}
      prefetch={intent || (warm && item.warm) ? true : null}
      onPointerEnter={() => setIntent(true)}
      onFocus={() => setIntent(true)}
      onTouchStart={() => setIntent(true)}
      onClick={onNavigate}
      aria-current={active ? "page" : undefined}
      className={cn(
        "flex items-center rounded-control transition-colors duration-150 ease-out",
        drawer ? "h-tap gap-3 px-3 text-15" : "h-8 gap-2 px-2 text-14",
        active
          ? "bg-element-active font-medium text-fg"
          : "text-fg-muted hover:bg-element-hover hover:text-fg",
      )}
    >
      <item.icon className={drawer ? "size-5 shrink-0" : "size-4 shrink-0"} strokeWidth={1.5} />
      {/* Icon-only rail: the name stays for screen readers; the tooltip shows it. */}
      <span className={drawer ? undefined : "rail-narrow:sr-only"}>{item.label}</span>
      {/* After a Get-started banner action pointing at this page. */}
      {spotlight?.nav === item.href ? <Spotlight key={spotlight.run} placement="inside" /> : null}
    </Link>
  );
  // Phones (the drawer) have no hover and rarely a keyboard.
  if (drawer) return link;
  return (
    <Tooltip
      content={<ShortcutHint label={shortcut.label} keys={shortcut.keys} />}
      side="right"
      delay={SHORTCUT_TOOLTIP_DELAY_MS}
    >
      {link}
    </Tooltip>
  );
}

/**
 * "Feedback" at the foot of the nav, above the account (ADR 0022). Styled like a NavLink but not
 * one: no page, no `g` shortcut. On the icon-only rail its name moves into a tooltip.
 */
function FeedbackButton({ drawer, onClick }: { drawer?: boolean; onClick: () => void }) {
  const button = (
    <button
      type="button"
      onClick={onClick}
      className={cn(
        "flex w-full items-center rounded-control text-fg-muted transition-colors duration-150 ease-out hover:bg-element-hover hover:text-fg",
        drawer ? "h-tap gap-3 px-3 text-15" : "h-8 gap-2 px-2 text-14",
      )}
    >
      <MessageSquare className={drawer ? "size-5 shrink-0" : "size-4 shrink-0"} strokeWidth={1.5} />
      <span className={drawer ? undefined : "rail-narrow:sr-only"}>Feedback</span>
    </button>
  );
  if (drawer) return button;
  return (
    <>
      <div className="rail-wide:hidden">
        <Tooltip content="Feedback" side="right">
          {button}
        </Tooltip>
      </div>
      <div className="hidden rail-wide:block">{button}</div>
    </>
  );
}

/**
 * The phone nav (below `sm`, where the rail is hidden): a left sheet opened by the menu button in
 * each page's title row. Closes on navigation and Escape, and hands focus back to that button.
 */
function NavDrawer({
  account,
  warm,
  onFeedback,
  items,
}: {
  account?: React.ReactNode;
  warm: boolean;
  /** Shows "Feedback" above the account; called after the drawer closes. */
  onFeedback?: () => void;
  items: NavItem[];
}) {
  const pathname = usePathname();
  const drawer = useNavDrawer();
  const setOpen = drawer?.setOpen;
  const handingOff = useRef(false);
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
          // The public page, as the rail's brand; navigating closes the drawer.
          <Link
            href="/home"
            prefetch={false}
            className="-mx-2 flex h-tap items-center gap-2 rounded-control px-2 font-semibold text-16 tracking-tight"
          >
            <Wordmark className="size-6" />
            LeetLog
          </Link>
        }
        onCloseAutoFocus={(event) => {
          event.preventDefault();
          // Closed to open Feedback: its dialog has the focus now.
          if (handingOff.current) {
            handingOff.current = false;
            return;
          }
          // After a navigation the button that opened the drawer is gone: use the new page's.
          const button = drawer.trigger.current?.isConnected
            ? drawer.trigger.current
            : document.querySelector<HTMLButtonElement>("[data-nav-menu-button]");
          button?.focus();
        }}
      >
        <div className="flex h-full flex-col gap-1 p-2">
          <nav aria-label="Main" className="flex flex-col gap-1">
            {items.map((item) => (
              <NavLink
                key={item.href}
                item={item}
                active={isActive(pathname, item.href)}
                warm={warm}
                drawer
                onNavigate={() => drawer.setOpen(false)}
              />
            ))}
          </nav>
          <div className="mt-auto flex flex-col gap-2 pt-4">
            {onFeedback ? (
              <FeedbackButton
                drawer
                onClick={() => {
                  handingOff.current = true;
                  drawer.setOpen(false);
                  onFeedback();
                }}
              />
            ) : null}
            {account}
          </div>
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
  feedback = false,
  assessmentUser = false,
}: {
  userMenu?: React.ReactNode;
  /** The account entry for the phone drawer, with its label shown. */
  drawerUserMenu?: React.ReactNode;
  collapsed?: boolean;
  /** Show the Feedback button: a real (non-Demo) user, with feedback configured on the server. */
  feedback?: boolean;
  /** Shows Goal. */
  assessmentUser?: boolean;
}) {
  const pathname = usePathname();
  const items = navItems(assessmentUser);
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
  const [feedbackOpen, setFeedbackOpen] = useState(false);
  const [warm, setWarm] = useState(false);
  useEffect(() => {
    const timer = window.setTimeout(() => setWarm(true), WARM_DELAY_MS);
    return () => window.clearTimeout(timer);
  }, []);

  const brand = (
    <Link
      href="/home"
      prefetch={false}
      className="flex h-10 items-center gap-2 px-2 font-semibold text-16 text-fg tracking-tight"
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
        className="sticky top-0 hidden h-viewport w-nav-collapsed shrink-0 flex-col gap-1 border-line border-r bg-surface px-2 py-3 sm:flex rail-wide:w-nav"
      >
        {/* Icon-only between sm and lg (or collapsed), so the name moves into a tooltip as for the
            links below. */}
        <div className="rail-wide:hidden">
          <Tooltip content="LeetLog" side="right">
            {brand}
          </Tooltip>
        </div>
        <div className="hidden rail-wide:block">{brand}</div>

        {items.map((item) => (
          <NavLink key={item.href} item={item} active={isActive(pathname, item.href)} warm={warm} />
        ))}

        <div className="mt-auto flex flex-col gap-1">
          {feedback ? <FeedbackButton onClick={() => setFeedbackOpen(true)} /> : null}
          <div className="flex flex-col gap-1 rail-wide:flex-row rail-wide:items-center">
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
        </div>
      </nav>
      <NavDrawer
        account={drawerUserMenu}
        warm={warm}
        items={items}
        onFeedback={feedback ? () => setFeedbackOpen(true) : undefined}
      />
      {feedback ? <FeedbackDialog open={feedbackOpen} onOpenChange={setFeedbackOpen} /> : null}
    </>
  );
}
