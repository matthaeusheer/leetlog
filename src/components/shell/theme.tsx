"use client";

import { Monitor, Moon, Sun } from "lucide-react";
import { useEffect, useState } from "react";
import { Button } from "@/components/ui/button";
import { Tooltip } from "@/components/ui/tooltip";
import { cn } from "@/lib/cn";

export type ThemePref = "system" | "light" | "dark";
const KEY = "leetlog-theme";
/** Fired on every change, so the rail toggle and the drawer switch stay in step. */
const EVENT = "leetlog-theme-change";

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
    const onPref = () => setPref(readThemePref());
    media.addEventListener("change", onChange);
    window.addEventListener(EVENT, onPref);
    return () => {
      media.removeEventListener("change", onChange);
      window.removeEventListener(EVENT, onPref);
    };
  }, []);

  const set = (next: ThemePref) => {
    setPref(next);
    try {
      localStorage.setItem(KEY, next);
    } catch {}
    apply(next);
    window.dispatchEvent(new Event(EVENT));
  };

  return { pref, set };
}

const ORDER: ThemePref[] = ["dark", "light", "system"];
const ICON = { system: Monitor, light: Sun, dark: Moon };
const LABEL: Record<ThemePref, string> = { dark: "Dark", light: "Light", system: "System" };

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

/** The phone drawer's theme control: three labelled segments, so no bare icon has to explain itself. */
export function ThemeSwitch() {
  const { pref, set } = useTheme();
  return (
    <fieldset className="flex gap-1 rounded-control bg-gray-3 p-1">
      <legend className="sr-only">Theme</legend>
      {ORDER.map((option) => (
        <button
          key={option}
          type="button"
          aria-pressed={pref === option}
          onClick={() => set(option)}
          className={cn(
            "flex h-10 flex-1 items-center justify-center rounded-control text-14 transition-colors duration-150 ease-out",
            pref === option
              ? "bg-gray-1 font-medium text-gray-12 shadow-popover"
              : "text-gray-11 hover:text-gray-12",
          )}
        >
          {LABEL[option]}
        </button>
      ))}
    </fieldset>
  );
}
