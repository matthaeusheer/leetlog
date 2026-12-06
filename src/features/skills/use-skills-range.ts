"use client";

import { useSyncExternalStore } from "react";
import { DEFAULT_RANGE, SKILL_RANGES, type SkillRange } from "@/lib/skills";

const KEY = "leetlog-skills-range";
const CHANGE_EVENT = "leetlog-skills-range-change";
/** This tab's choice, so the select works even where storage cannot be written. */
let memory: SkillRange | null = null;

function read(): SkillRange {
  if (memory) return memory;
  try {
    const stored = Number(localStorage.getItem(KEY));
    return SKILL_RANGES.find((range) => range === stored) ?? DEFAULT_RANGE;
  } catch {
    return DEFAULT_RANGE;
  }
}

function subscribe(onChange: () => void) {
  window.addEventListener(CHANGE_EVENT, onChange);
  return () => window.removeEventListener(CHANGE_EVENT, onChange);
}

/**
 * The Skills range, remembered per browser. `null` until the browser is read (the server
 * render and hydration), so the page can wait instead of flashing the default.
 */
export function useSkillsRange(): [SkillRange | null, (range: SkillRange) => void] {
  const range = useSyncExternalStore<SkillRange | null>(subscribe, read, () => null);
  const set = (next: SkillRange) => {
    memory = next;
    try {
      localStorage.setItem(KEY, String(next));
    } catch {}
    window.dispatchEvent(new Event(CHANGE_EVENT));
  };
  return [range, set];
}
