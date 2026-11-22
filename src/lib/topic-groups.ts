import type { Topic } from "@/lib/types";

/**
 * Templates and Patterns are laid out in sections, one per Topic. The sections, the Topic badges
 * on the cards and the Topic filter all come from the same list (the user's topics, in topic
 * order), so a badge always has a section.
 */
export type TopicSection<T> = {
  /** Topic id, or `none` for the section of items without a Topic. */
  key: string;
  topic: Topic | null;
  items: T[];
};

export const NO_TOPIC_KEY = "none";

/**
 * Sections in topic order, only for Topics that have items, then "No topic" last. An item with
 * several Topics appears in each of their sections; ids that are not in `topics` count as none.
 */
export function groupByTopic<T>(
  items: T[],
  topics: Topic[],
  topicIdsOf: (item: T) => string[],
): TopicSection<T>[] {
  const known = new Set(topics.map((topic) => topic.id));
  const byTopic = new Map<string, T[]>();
  const untopiced: T[] = [];
  for (const item of items) {
    const ids = [...new Set(topicIdsOf(item).filter((id) => known.has(id)))];
    if (!ids.length) untopiced.push(item);
    for (const id of ids) byTopic.set(id, [...(byTopic.get(id) ?? []), item]);
  }
  const sections: TopicSection<T>[] = topics.flatMap((topic) => {
    const list = byTopic.get(topic.id);
    return list ? [{ key: topic.id, topic, items: list }] : [];
  });
  if (untopiced.length) sections.push({ key: NO_TOPIC_KEY, topic: null, items: untopiced });
  return sections;
}
