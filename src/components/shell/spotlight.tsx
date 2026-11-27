"use client";

import { usePathname } from "next/navigation";
import { createContext, useContext, useMemo, useReducer } from "react";
import {
  initialSpotlight,
  type SpotlightState,
  type SpotlightTarget,
  spotlightReducer,
} from "@/lib/spotlight";

type SpotlightContext = SpotlightState & {
  /** A Get-started banner action: spotlight the nav item of `target`. */
  point: (target: SpotlightTarget) => void;
  /** The spotlit create button was used: the hand-off is over. */
  used: () => void;
};

const Context = createContext<SpotlightContext | null>(null);

/**
 * Where the Spotlight points across pages (GLOSSARY.md): a banner action spotlights a nav item;
 * arriving at that page hands it to the page's create button once. Pages and the nav read it.
 */
export function SpotlightProvider({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const [state, dispatch] = useReducer(spotlightReducer, pathname, initialSpotlight);
  // Updated while rendering, so the page arriving already sees the hand-off.
  if (state.pathname !== pathname) dispatch({ type: "pathname", pathname });
  const value = useMemo(
    () => ({
      ...state,
      point: (target: SpotlightTarget) => dispatch({ type: "banner", target }),
      used: () => dispatch({ type: "used" }),
    }),
    [state],
  );
  return <Context value={value}>{children}</Context>;
}

export function useSpotlight() {
  return useContext(Context);
}
