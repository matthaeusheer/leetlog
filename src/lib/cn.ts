import { type ClassValue, clsx } from "clsx";
import { extendTailwindMerge } from "tailwind-merge";

// Teach tailwind-merge the custom tokens from src/styles/tokens.css so that
// e.g. `w-full` + `w-col-md` resolves to the latter.
const twMerge = extendTailwindMerge({
  extend: {
    theme: {
      spacing: [
        "nav",
        "nav-collapsed",
        "popover",
        "sheet",
        "sheet-wide",
        "drawer",
        "tap",
        "mascot",
        "table-min",
        "cell",
        "reflection-max",
        "row-done",
        "section",
        "hero",
        { hero: ["mark", "mark-sm"] },
        { num: ["1", "2", "3", "4"] },
        {
          col: [
            "xs",
            "sm",
            "md",
            "lg",
            "name",
            "date",
            "topic",
            "difficulty",
            "time",
            "before",
            "solved",
            "actions",
            "reflection",
          ],
        },
      ],
      container: ["prose", "article", "content", "dialog", "palette", "landing"],
      text: ["12", "13", "14", "15", "16", "20", "24", "32", "48", "64"],
      radius: ["chip", "control", "card"],
      shadow: ["popover"],
    },
  },
});

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}
