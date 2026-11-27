"use client";

import { useEffect, useState } from "react";
import { useDemo } from "@/components/shell/demo";
import { type Suggestions, suggestLinks } from "./actions";
import type { SuggestInput } from "./suggest-input";

export const NO_SUGGESTIONS: Suggestions = { topic: [], template: [], pattern: [], problem: [] };

/** The ids of the Suggested links strong enough for a chip, at most `max`. */
export const chipIds = (list: Suggestions[keyof Suggestions], max = 3) =>
  list
    .filter((item) => item.chip)
    .slice(0, max)
    .map((item) => item.id);

/** An item's fields as one text for the matcher, empty ones left out. */
export const joinFields = (...fields: (string | null | undefined)[]) =>
  fields.filter((field) => field?.trim()).join("\n");

/** Typing pauses this long before the suggestions follow. */
const DEBOUNCE_MS = 400;

/**
 * Suggested links for the item being edited, following its words and links as they change
 * (debounced). The last answer stays until the next one arrives, so chips do not flicker; a failed
 * request keeps it too (suggestions are a hint, not worth an error). None in the demo.
 */
export function useSuggestions(input: SuggestInput | null): Suggestions {
  const demo = useDemo();
  const [suggestions, setSuggestions] = useState(NO_SUGGESTIONS);
  // A key, so a new object with the same content asks nothing.
  const key =
    demo || !input || !(input.title.trim() || input.text.trim()) ? null : JSON.stringify(input);

  useEffect(() => {
    if (key === null) {
      setSuggestions(NO_SUGGESTIONS);
      return;
    }
    let cancelled = false;
    const timer = setTimeout(() => {
      suggestLinks(JSON.parse(key) as SuggestInput)
        .then((result) => {
          if (!cancelled && result.ok) setSuggestions(result.data);
        })
        .catch(() => {});
    }, DEBOUNCE_MS);
    return () => {
      cancelled = true;
      clearTimeout(timer);
    };
  }, [key]);

  return suggestions;
}
