import type { LinkedEntity } from "@/features/links/queries";
import type { Pattern } from "@/lib/types";

export type PatternEntry = { id: string; pattern: Pattern; links: LinkedEntity[] };

/** The Topic links of a pattern: the badges on its card, and the sections it is listed in. */
export const topicLinks = (links: LinkedEntity[]) => links.filter((link) => link.kind === "topic");

export const patternTopicIds = ({ links }: PatternEntry) =>
  topicLinks(links).map((link) => link.id);
