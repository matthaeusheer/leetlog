"use client";

import { Monitor, Moon, Sun } from "lucide-react";
import { useEffect, useState } from "react";
import { Button } from "@/components/ui/button";
import { Tooltip } from "@/components/ui/tooltip";
import { cn } from "@/lib/cn";

export type ThemePref = "system" | "light" | "dark";
const KEY = "leetlog-theme";
/** Fired on every change, so the rail toggle and the Settings switch stay in step. */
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
  // The stored choice is only known in the browser: until then, `pref` is the default.
  const [ready, setReady] = useState(false);

  useEffect(() => {
    setPref(readThemePref());
    setReady(true);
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

  return { pref, set, ready };
}

const ORDER: ThemePref[] = ["dark", "light", "system"];
const ICON = { system: Monitor, light: Sun, dark: Moon };
const LABEL: Record<ThemePref, string> = { dark: "Dark", light: "Light", system: "System" };

export function ThemeToggle() {
  const { pref, set, ready } = useTheme();
  const Icon = ICON[pref];
  const next = ORDER[(ORDER.indexOf(pref) + 1) % ORDER.length];
  return (
    <Tooltip content={`Theme: ${pref}`} side="right">
      <Button
        variant="ghost"
        size="icon"
        aria-label={`Theme: ${pref}. Switch to ${next}`}
        onClick={() => set(next)}
        className={ready ? "animate-fade-in" : "invisible"}
      >
        <Icon strokeWidth={1.5} />
      </Button>
    </Tooltip>
  );
}

/**
 * The Settings theme control: three labelled segments, so no bare icon has to explain itself.
 * Compact, the same height and type size as the Filter and Sort controls. Hidden until the stored
 * choice is read, so it never shows Dark first.
 */
export function ThemeSwitch() {
  const { pref, set, ready } = useTheme();
  return (
    // The row is a div inside the fieldset: a fieldset's own box doesn't stretch its children.
    <fieldset className={cn("self-start", ready ? "animate-fade-in" : "invisible")}>
      <legend className="sr-only">Theme</legend>
      <div className="flex h-8 gap-px rounded-control border border-gray-6 p-px">
        {ORDER.map((option) => (
          <button
            key={option}
            type="button"
            aria-pressed={pref === option}
            onClick={() => set(option)}
            className={cn(
              "flex items-center justify-center rounded-chip px-3 text-13 transition-colors duration-150 ease-out focus-visible:-outline-offset-2",
              pref === option
                ? "bg-gray-5 font-medium text-gray-12"
                : "text-gray-11 hover:bg-gray-3 hover:text-gray-12",
            )}
          >
            {LABEL[option]}
          </button>
        ))}
      </div>
    </fieldset>
  );
}
