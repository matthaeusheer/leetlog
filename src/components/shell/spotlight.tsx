"use client";

import { usePathname } from "next/navigation";
import { createContext, useContext, useEffect, useMemo, useReducer, useRef } from "react";
import {
  firstProblemSaved,
  initialSpotlight,
  type SpotlightState,
  type SpotlightTarget,
  spotlightReducer,
} from "@/lib/spotlight";

type SpotlightActions = {
  /** A Get-started banner action: spotlight the nav item of `target`. */
  point: (target: SpotlightTarget) => void;
  /** The spotlit create button was used: the hand-off is over. */
  used: () => void;
  /** The first Problem was saved: spotlight the Dashboard nav item, once. */
  saved: () => void;
};

type SpotlightContext = SpotlightState & SpotlightActions;

const Context = createContext<SpotlightContext | null>(null);

/**
 * Where the Spotlight points across pages (GLOSSARY.md): a banner action spotlights a nav item;
 * arriving at that page hands it to the page's create button once. The first saved Problem
 * spotlights the Dashboard nav item once. Pages and the nav read it.
 */
export function SpotlightProvider({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const [state, dispatch] = useReducer(spotlightReducer, pathname, initialSpotlight);
  // Updated while rendering, so the page arriving already sees the hand-off.
  if (state.pathname !== pathname) dispatch({ type: "pathname", pathname });
  // Stable, so effects that call them do not run again on every Spotlight change.
  const actions = useMemo<SpotlightActions>(
    () => ({
      point: (target) => dispatch({ type: "banner", target }),
      used: () => dispatch({ type: "used" }),
      saved: () => dispatch({ type: "first-saved" }),
    }),
    [],
  );
  const value = useMemo(() => ({ ...state, ...actions }), [state, actions]);
  return <Context value={value}>{children}</Context>;
}

export function useSpotlight() {
  return useContext(Context);
}

/**
 * Spotlights the Dashboard nav item (phones: the menu button) the moment the saved Problem
 * count goes from 0 to 1 while the page is open (`firstProblemSaved`). Not on a later save, not
 * on a page that loads with Problems already saved.
 */
export function useFirstProblemSpotlight(savedProblems: number, demo: boolean) {
  const saved = useSpotlight()?.saved;
  const before = useRef(savedProblems);
  useEffect(() => {
    if (firstProblemSaved({ before: before.current, after: savedProblems, demo })) saved?.();
    before.current = savedProblems;
  }, [savedProblems, demo, saved]);
}
