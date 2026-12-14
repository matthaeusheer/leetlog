"use client";

import { useEffect } from "react";

/**
 * `/settings#<card>` (a landing page's "Set up instructions"): opens that card and scrolls to it,
 * on load and when the hash changes.
 */
export function OpenSetupCard() {
  useEffect(() => {
    const open = () => {
      const id = decodeURIComponent(window.location.hash.slice(1));
      const card = id ? document.getElementById(id) : null;
      const details = card?.querySelector("details");
      if (!card || !details) return;
      details.open = true;
      card.scrollIntoView({ block: "start" });
    };
    open();
    window.addEventListener("hashchange", open);
    return () => window.removeEventListener("hashchange", open);
  }, []);
  return null;
}
