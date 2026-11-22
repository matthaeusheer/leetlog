import { BookOpen, Hash, Lightbulb, type LucideIcon, Table2 } from "lucide-react";
import type { EntityKind } from "./types";

/** What an item can be linked to, in the order links and link search results are listed. */
export const ENTITY_KINDS: { kind: EntityKind; label: string; icon: LucideIcon }[] = [
  { kind: "template", label: "Templates", icon: BookOpen },
  { kind: "pattern", label: "Patterns", icon: Lightbulb },
  { kind: "problem", label: "Problems", icon: Table2 },
  { kind: "topic", label: "Topics", icon: Hash },
];
