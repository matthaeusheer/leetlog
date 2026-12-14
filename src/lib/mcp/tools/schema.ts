import type { ToolAnnotations } from "@modelcontextprotocol/sdk/types.js";
import { z } from "zod";
import { ENTITY_KIND_VALUES, isUuid } from "@/lib/links";

/** Any uuid, as the app accepts them (seeded ids are not all version 4). */
export const id = z.string().refine(isUuid, "Not an id.");

export const ITEM_KINDS = ["template", "pattern", "problem"] as const;

export const entityRef = z.object({ kind: z.enum(ENTITY_KIND_VALUES), id });

/** Markdown text of a field; null or "" clears it. Limits are the database's (limits.ts). */
export const markdown = (max = 20_000) => z.string().max(max).nullable().optional();

export const READ_ONLY: ToolAnnotations = { readOnlyHint: true, openWorldHint: false };
export const WRITES: ToolAnnotations = {
  readOnlyHint: false,
  destructiveHint: false,
  openWorldHint: false,
};
/** Removes or overwrites something: clients ask the user first. */
export const DESTRUCTIVE: ToolAnnotations = {
  readOnlyHint: false,
  destructiveHint: true,
  openWorldHint: false,
};
