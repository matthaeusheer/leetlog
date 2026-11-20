"use client";

import { Monitor, Moon, Sun } from "lucide-react";
import { useEffect, useState } from "react";
import { Button } from "@/components/ui/button";
import { Tooltip } from "@/components/ui/tooltip";

export type ThemePref = "system" | "light" | "dark";
const KEY = "leetlog-theme";

/** Inline, render-blocking script: applies the theme before first paint (no flash). */
export const themeScript = `(function(){try{var p=localStorage.getItem("${KEY}")||"dark";var d=p==="dark"||(p==="system"&&matchMedia("(prefers-color-scheme: dark)").matches);document.documentElement.classList.toggle("dark",d);}catch(e){}})();`;

function apply(pref: ThemePref) {
  const dark =
    pref === "dark" || (pref === "system" && matchMedia("(prefers-color-scheme: dark)").matches);
  document.documentElement.classList.toggle("dark", dark);
}

export function readThemePref(): ThemePref {
  try {
    const value = localStorage.getItem(KEY);
    return value === "light" || value === "system" ? value : "dark";
  } catch {
    return "dark";
  }
}

export function useTheme() {
  const [pref, setPref] = useState<ThemePref>("dark");

  useEffect(() => {
    setPref(readThemePref());
    const media = matchMedia("(prefers-color-scheme: dark)");
    const onChange = () => apply(readThemePref());
    media.addEventListener("change", onChange);
    return () => media.removeEventListener("change", onChange);
  }, []);

  const set = (next: ThemePref) => {
    setPref(next);
    try {
      localStorage.setItem(KEY, next);
    } catch {}
    apply(next);
  };

  return { pref, set };
}

const ORDER: ThemePref[] = ["dark", "light", "system"];
const ICON = { system: Monitor, light: Sun, dark: Moon };

export function ThemeToggle() {
  const { pref, set } = useTheme();
  const Icon = ICON[pref];
  const next = ORDER[(ORDER.indexOf(pref) + 1) % ORDER.length];
  return (
    <Tooltip content={`Theme: ${pref}`} side="right">
      <Button
        variant="ghost"
        size="icon"
        aria-label={`Theme: ${pref}. Switch to ${next}`}
        onClick={() => set(next)}
      >
        <Icon strokeWidth={1.5} />
      </Button>
    </Tooltip>
  );
}
