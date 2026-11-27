import { CONCEPTS, TOPIC, TOPIC_ALIASES } from "./lexicon";
import { type Analyzed, analyze, trigramSimilarity } from "./text";

/** How much a weak alias (a generic word) counts against a real name of the concept. */
const WEAK = 0.35;
/** Activation passed along one edge: concept → related concept, concept → Topic. */
const DECAY = 0.5;
const TOPIC_DECAY = 0.6;
/** A concept's later Topics count this much of its main one. */
const SECONDARY_TOPIC = 0.6;
/** The longest alias, in words. */
const MAX_WORDS = 7;

/** Letters and digits only: the key spaces, hyphens and joined spellings share. */
const compact = (text: string) => text.toLowerCase().replace(/[^a-z0-9]/g, "");

/** The node of a Topic in a concept vector: a NeetCode Topic by its canonical name, else its own. */
export const topicNode = (name: string) => `topic:${compact(canonicalTopic(name) ?? name)}`;

const TOPIC_KEYS = new Map<string, string>();
for (const name of Object.values(TOPIC)) {
  TOPIC_KEYS.set(compact(name), name);
  for (const alias of TOPIC_ALIASES[name] ?? []) TOPIC_KEYS.set(compact(alias), name);
}

const canonical = new Map<string, string | null>();

/** The NeetCode Topic a user's Topic name stands for (renamed, respelled), or null for a custom one. */
export function canonicalTopic(name: string): string | null {
  const key = compact(name);
  if (!key) return null;
  const known = canonical.get(key);
  if (known !== undefined) return known;
  let best = TOPIC_KEYS.get(key) ?? null;
  if (!best) {
    let bestScore = 0.7;
    for (const [candidate, topic] of TOPIC_KEYS) {
      const score = trigramSimilarity(key, candidate);
      if (score > bestScore) [best, bestScore] = [topic, score];
    }
  }
  // Bounded: Topic names are few, but they come from users.
  if (canonical.size > 2000) canonical.clear();
  canonical.set(key, best);
  return best;
}

type Entry = { concept: string; weight: number };

/** Alias key (stems joined, no spaces) → the concepts it names. */
const ALIASES = new Map<string, Entry[]>();
/** Every leading part of an alias key: a scan stops extending a phrase once it leaves these. */
const PREFIXES = new Set<string>();
const phraseKey = (phrase: string) => analyze(phrase).stems.join("");
for (const concept of CONCEPTS) {
  const add = (alias: string, weight: number) => {
    const key = phraseKey(alias);
    const list = ALIASES.get(key) ?? [];
    if (!list.some((entry) => entry.concept === concept.id)) {
      list.push({ concept: concept.id, weight });
      ALIASES.set(key, list);
      for (let end = 1; end <= key.length; end++) PREFIXES.add(key.slice(0, end));
    }
  };
  for (const alias of concept.aliases) add(alias, 1);
  for (const alias of concept.weak ?? []) add(alias, WEAK);
}

const BY_ID = new Map(CONCEPTS.map((concept) => [concept.id, concept]));

/**
 * Concepts named in a text, with summed hit weights. At each word the longest alias wins; a
 * phrase never starts or ends on a stop word ("in order to" is not in-order).
 */
export function conceptHits(
  text: string | Analyzed,
  weight = 1,
  into = new Map<string, number>(),
): Map<string, number> {
  const { stems, stop } = typeof text === "string" ? analyze(text) : text;
  let i = 0;
  while (i < stems.length) {
    let matched = 0;
    if (!stop[i]) {
      let key = "";
      let entries: Entry[] | undefined;
      for (let n = 1; n <= MAX_WORDS && i + n <= stems.length; n++) {
        key += stems[i + n - 1];
        if (!PREFIXES.has(key)) break;
        if (stop[i + n - 1]) continue;
        const found = ALIASES.get(key);
        if (found) [entries, matched] = [found, n];
      }
      for (const entry of entries ?? []) {
        into.set(entry.concept, (into.get(entry.concept) ?? 0) + entry.weight * weight);
      }
    }
    i += matched || 1;
  }
  return into;
}

/** A field of an item and how much its words count (a title more than its body). */
export type Field = { text: string | Analyzed; weight: number };
/** A Topic the item is in, as a node of the vector. */
export type OwnTopic = string | { node: string; weight: number };

/**
 * Concept activation of an item: each named concept (saturating in its hits), plus one hop of
 * spreading to related concepts and Topics, plus the item's own Topics.
 */
export function conceptVector(fields: Field[], topics: OwnTopic[] = []): Map<string, number> {
  const raw = new Map<string, number>();
  for (const field of fields) if (field.text) conceptHits(field.text, field.weight, raw);

  const direct = new Map<string, number>();
  for (const [id, hits] of raw) direct.set(id, 1 - Math.exp(-hits));

  const spread = new Map<string, number>();
  const pass = (to: string, amount: number) => spread.set(to, (spread.get(to) ?? 0) + amount);
  for (const [id, value] of direct) {
    const concept = BY_ID.get(id);
    if (!concept) continue;
    for (const related of concept.related ?? []) pass(related, value);
    (concept.topics ?? []).forEach((topic, index) => {
      pass(topicNode(topic), value * (index === 0 ? 1 : SECONDARY_TOPIC));
    });
  }

  const vector = new Map(direct);
  for (const [id, sum] of spread) {
    const decay = id.startsWith("topic:") ? TOPIC_DECAY : DECAY;
    const passed = decay * (1 - Math.exp(-sum));
    const own = vector.get(id) ?? 0;
    vector.set(id, 1 - (1 - own) * (1 - passed));
  }
  for (const topic of topics) {
    const { node, weight } = typeof topic === "string" ? { node: topic, weight: 1 } : topic;
    vector.set(node, Math.max(vector.get(node) ?? 0, weight));
  }
  return vector;
}

/** Cosine similarity of two sparse vectors. */
export function cosine(a: Map<string, number>, b: Map<string, number>): number {
  if (!a.size || !b.size) return 0;
  const [small, large] = a.size <= b.size ? [a, b] : [b, a];
  let dot = 0;
  for (const [id, value] of small) {
    const other = large.get(id);
    if (other) dot += value * other;
  }
  if (!dot) return 0;
  return dot / (norm(a) * norm(b));
}

const norms = new WeakMap<Map<string, number>, number>();
function norm(vector: Map<string, number>): number {
  let cached = norms.get(vector);
  if (cached === undefined) {
    cached = 0;
    for (const value of vector.values()) cached += value * value;
    cached = Math.sqrt(cached);
    norms.set(vector, cached);
  }
  return cached;
}

/**
 * How much of `query`'s concept mass `item` holds too (0 to 1). Unlike the cosine it does not
 * punish an item for also being about other things (a Template for trees and grids).
 */
export function coverage(query: Map<string, number>, item: Map<string, number>): number {
  let total = 0;
  let shared = 0;
  for (const [id, value] of query) {
    total += value;
    const other = item.get(id);
    if (other) shared += Math.min(value, other);
  }
  return total ? shared / total : 0;
}
