import { type EntityRef, isEntityRefList, isUuid, isUuidList } from "@/lib/links";
import type { EntityKind } from "@/lib/types";
import type { EntityOption } from "./search";

/** A Suggested link: `chip` when it is strong enough to show as a chip, not only in the picker. */
export type Suggestion = EntityOption & { chip: boolean };
export type Suggestions = Record<EntityKind, Suggestion[]>;
export const NO_SUGGESTIONS: Suggestions = { topic: [], template: [], pattern: [], problem: [] };

/** An item's fields as one text for the matcher, empty ones left out. */
export const joinFields = (...fields: (string | null | undefined)[]) =>
  fields.filter((field) => field?.trim()).join("\n");

/** The kinds edited in an Editor or the Problem details, which ask for Suggested links. */
export const SUGGEST_KINDS = ["template", "pattern", "problem"] as const;
export type SuggestKind = (typeof SUGGEST_KINDS)[number];

/** What the matcher reads of the item being edited: its current, maybe unsaved, words and links. */
export type SuggestInput = {
  kind: SuggestKind;
  /** Stored items only; a draft has none. */
  id?: string;
  title: string;
  /** Its other fields as one text (Markdown fine). */
  text: string;
  number: number | null;
  /** Its Topics (a Template's or Problem's one, a Pattern's links). */
  topicIds: string[];
  /** What it links to now, left out of the suggestions. */
  links: EntityRef[];
};

export const MAX_SUGGEST_TITLE = 300;
/** More than this is cut: the first part of a long text says what it is about. */
export const MAX_SUGGEST_TEXT = 20_000;
const MAX_TOPICS = 20;

/** The input as the server may use it, or null when anything in it is not what it claims. */
export function parseSuggestInput(value: unknown): SuggestInput | null {
  if (typeof value !== "object" || value === null) return null;
  const {
    kind,
    id,
    title,
    text = "",
    number = null,
    topicIds = [],
    links = [],
  } = value as Record<string, unknown>;
  if (typeof kind !== "string" || !(SUGGEST_KINDS as readonly string[]).includes(kind)) return null;
  if (id !== undefined && !isUuid(id)) return null;
  if (typeof title !== "string" || typeof text !== "string") return null;
  if (number !== null && !(typeof number === "number" && Number.isSafeInteger(number))) return null;
  if (!isUuidList(topicIds, MAX_TOPICS) || !isEntityRefList(links)) return null;
  return {
    kind: kind as SuggestKind,
    ...(id !== undefined ? { id } : {}),
    title: title.slice(0, MAX_SUGGEST_TITLE),
    text: text.slice(0, MAX_SUGGEST_TEXT),
    number,
    topicIds,
    links: links.map((link) => ({ kind: link.kind, id: link.id })),
  };
}
