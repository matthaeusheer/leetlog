"use client";

import { Menu } from "lucide-react";
import { createContext, useContext, useMemo, useRef, useState } from "react";
import { Spotlight } from "@/components/ui/spotlight";
import { useSpotlight } from "./spotlight";

type NavDrawerState = {
  open: boolean;
  setOpen: (open: boolean) => void;
  /** The menu button that opened the drawer, so focus can go back to it on close. */
  trigger: React.RefObject<HTMLButtonElement | null>;
};

const NavDrawerContext = createContext<NavDrawerState | null>(null);

/** Shares the phone nav drawer's open state between the page headers' menu button and the drawer. */
export function NavDrawerProvider({ children }: { children: React.ReactNode }) {
  const [open, setOpen] = useState(false);
  const trigger = useRef<HTMLButtonElement>(null);
  const value = useMemo(() => ({ open, setOpen, trigger }), [open]);
  return <NavDrawerContext value={value}>{children}</NavDrawerContext>;
}

export function useNavDrawer() {
  return useContext(NavDrawerContext);
}

/**
 * Opens the nav drawer. First in every page's title row below `sm`, where the rail is hidden.
 * The 20px icon sits on the page gutter; the 44px tap target reaches past it.
 */
export function NavMenuButton() {
  const drawer = useNavDrawer();
  const spotlight = useSpotlight();
  return (
    <button
      type="button"
      data-nav-menu-button
      aria-label="Menu"
      aria-haspopup="dialog"
      aria-expanded={drawer?.open ?? false}
      onClick={(event) => {
        if (!drawer) return;
        drawer.trigger.current = event.currentTarget;
        drawer.setOpen(true);
      }}
      className="-my-2 -ml-3 inline-flex size-tap shrink-0 items-center justify-center rounded-control text-fg-muted transition-colors duration-150 ease-out hover:bg-element-hover hover:text-fg sm:hidden"
    >
      <Menu className="size-5" strokeWidth={1.5} />
      {/* After a Get-started banner action; the drawer's item takes over once it is open. */}
      {spotlight?.nav && !drawer?.open ? (
        <Spotlight key={spotlight.run} placement="inside" />
      ) : null}
    </button>
  );
}
