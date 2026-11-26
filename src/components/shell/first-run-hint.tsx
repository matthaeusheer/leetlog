"use client";

import { createContext, useContext, useEffect, useMemo, useState } from "react";

type NavHintState = { on: boolean; setOn: (on: boolean) => void };

const NavHintContext = createContext<NavHintState | null>(null);

/**
 * Whether the nav points at the Tracker (the First-run hint on the Dashboard). The page decides,
 * by rendering `NavHint`; the shell only shows it, so the layout loads nothing for it.
 */
export function NavHintProvider({ children }: { children: React.ReactNode }) {
  const [on, setOn] = useState(false);
  const value = useMemo(() => ({ on, setOn }), [on]);
  return <NavHintContext value={value}>{children}</NavHintContext>;
}

export function useNavHint() {
  return useContext(NavHintContext)?.on ?? false;
}

/**
 * Rendered by the Dashboard while the First-run hint applies: the Tracker item in the rail (on
 * phones the menu button, then the drawer's Tracker item) gets the beam. Each visit mounts it
 * again, so the beam runs again.
 */
export function NavHint() {
  const setOn = useContext(NavHintContext)?.setOn;
  useEffect(() => {
    setOn?.(true);
    return () => setOn?.(false);
  }, [setOn]);
  return null;
}
