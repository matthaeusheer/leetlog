"use client";

import { useRouter } from "next/navigation";
import { useEffect } from "react";
import { NAV_ITEMS } from "./nav-items";

function isTyping(target: EventTarget | null) {
  if (!(target instanceof HTMLElement)) return false;
  return (
    target.isContentEditable ||
    target.tagName === "INPUT" ||
    target.tagName === "TEXTAREA" ||
    target.tagName === "SELECT"
  );
}

/** Linear-style `g` + key navigation. */
export function useGoShortcuts() {
  const router = useRouter();
  useEffect(() => {
    let pendingG = 0;
    const onKey = (event: KeyboardEvent) => {
      if (event.metaKey || event.ctrlKey || event.altKey || isTyping(event.target)) return;
      if (event.key === "g" && !pendingG) {
        pendingG = window.setTimeout(() => {
          pendingG = 0;
        }, 800);
        return;
      }
      if (pendingG) {
        window.clearTimeout(pendingG);
        pendingG = 0;
        const item = NAV_ITEMS.find((nav) => nav.key === event.key);
        if (item) {
          event.preventDefault();
          router.push(item.href);
        }
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [router]);
}

/** `[` collapses and expands the rail from `lg`, where it has a labelled layout to switch from. */
export function useRailShortcut(toggle: () => void) {
  useEffect(() => {
    const wide = matchMedia("(width >= 64rem)"); // `lg`, as in tokens.css
    const onKey = (event: KeyboardEvent) => {
      // Option/AltGr may be how the layout types `[` (German): only Cmd and plain Ctrl opt out.
      if (event.key !== "[" || event.metaKey || (event.ctrlKey && !event.altKey)) return;
      if (event.defaultPrevented || isTyping(event.target) || !wide.matches) return;
      // Not under an open dialog or sheet.
      if (document.querySelector('[role="dialog"], [role="alertdialog"]')) return;
      event.preventDefault();
      toggle();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [toggle]);
}
