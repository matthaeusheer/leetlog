/** A picker candidate: whether it shares the Topic, and when it last changed (ISO timestamp). */
export type Suggestion = { id: string; updatedAt: string; sameTopic: boolean };

/**
 * What the kind-scoped link picker offers: items sharing the Topic first, then the rest, each most
 * recently updated first.
 */
export function orderSuggestions<T extends Suggestion>(items: T[], limit: number): T[] {
  const byId = new Map<string, T>();
  for (const item of items) {
    const seen = byId.get(item.id);
    if (!seen || (item.sameTopic && !seen.sameTopic)) byId.set(item.id, item);
  }
  return [...byId.values()]
    .sort(
      (a, b) => Number(b.sameTopic) - Number(a.sameTopic) || b.updatedAt.localeCompare(a.updatedAt),
    )
    .slice(0, limit);
}
