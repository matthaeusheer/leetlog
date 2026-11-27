import type { ChipOption } from "@/components/ui/chip-select";
import type { Tint } from "@/lib/tints";

type TopicLike = { id: string; name: string; hue: Tint };

/**
 * Every Topic of the user, in their order, as chip options: the Topic picker and the Topic filter
 * offer them all, whether they hold items or not.
 */
export const topicOptions = (topics: readonly TopicLike[]): ChipOption[] =>
  topics.map((topic) => ({ value: topic.id, label: topic.name, tint: topic.hue }));
