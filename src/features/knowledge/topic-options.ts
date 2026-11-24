import type { ChipOption } from "@/components/ui/chip-select";
import type { Tint } from "@/lib/tints";

type TopicLike = { id: string; name: string; hue: Tint };

/**
 * The Topic filter's options: the topics that have items, plus any selected topic that has none
 * (`?topic=` from the graph or a link), so its chip shows the name and the menu can clear it.
 */
export function topicFilterOptions<T>(
  topics: readonly TopicLike[],
  items: readonly T[],
  topicIdsOf: (item: T) => string[],
  selected: readonly string[],
): ChipOption[] {
  const used = new Set(items.flatMap(topicIdsOf));
  return topics
    .filter((topic) => used.has(topic.id) || selected.includes(topic.id))
    .map((topic) => ({ value: topic.id, label: topic.name, tint: topic.hue }));
}
