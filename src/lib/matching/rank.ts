import { catalogProblem } from "@/lib/knowledge/neetcode150";
import { conceptVector, cosine, coverage, type OwnTopic, topicNode } from "./concepts";
import { type Analyzed, analyze, gramSimilarity, termsOf, trigrams } from "./text";

export const MATCH_KINDS = ["topic", "template", "pattern", "problem"] as const;
export type MatchKind = (typeof MATCH_KINDS)[number];

type TopicRef = { id: string; name: string };

/** A row the matcher can suggest: its words, its Topics and its links. */
export type MatchItem = {
  kind: MatchKind;
  id: string;
  /** A Topic's or Template's name, a Pattern's title, a Problem's name. */
  title: string;
  /** Everything else it says (Markdown fine): fields, code, reflections. */
  text?: string;
  /** A Problem's LeetCode number. */
  number?: number | null;
  /** Its Topics (a Template's or Problem's one, a Pattern's links). */
  topics?: TopicRef[];
  /** Its other links, as `kind:id`. */
  links?: string[];
};

/** The item being edited: stored (`self`) or a draft. */
export type MatchQuery = Omit<MatchItem, "kind" | "id"> & {
  self?: { kind: MatchKind; id: string };
};

/** Each signal on 0..1, kept for tests and debugging; the UI never shows them. */
export type Signals = {
  concepts: number;
  words: number;
  spelling: number;
  graph: number;
  topic: number;
};
export type Match = { kind: MatchKind; id: string; title: string; score: number; signals: Signals };

/** How the signals add up. Tuned on the golden set (`golden.test.ts`). */
export const WEIGHTS: Signals = {
  concepts: 0.5,
  words: 0.3,
  spelling: 0.05,
  graph: 0.1,
  topic: 0.08,
};
/** Below this nothing is worth suggesting. */
export const MIN_SCORE = 0.1;

const TITLE_WEIGHT = 2;
/** BM25 counts a title word this many times. */
const TITLE_TF = 3;
const K1 = 1.2;
const B = 0.75;
/** The most query terms BM25 looks at (the rarest first). */
const MAX_QUERY_TERMS = 48;
/** Unknown query words looked up by spelling, at most (each scans the vocabulary). */
const MAX_FUZZY_WORDS = 8;
/** Unknown query words that lower the words signal, at most. */
const MAX_MISSING_WORDS = 12;
/** An unknown query word borrows the closest known one at this spelling similarity. */
const FUZZY_MIN = 0.45;
/** A concept this active is certain; weaker ones (a weak word in the text) count less. */
const SURE = 0.6;
/**
 * An item's Topics in its concept vector: a hint, not its subject (a Graphs Template can be the
 * best answer to a Trees question; the same-Topic signal counts sharing one). A Topic itself is
 * all its node.
 */
const OWN_TOPIC = 0.5;
/** Spread activation of a Topic's node at which the query is wholly about that Topic. */
const TOPIC_REACHED = 0.6;
/** A LeetCode number's NeetCode Topic, when the user did not choose one. */
const CATALOG_TOPIC = 0.3;

const keyOf = (item: { kind: string; id: string }) => `${item.kind}:${item.id}`;

function ownTopics(item: MatchQuery | MatchItem, self?: TopicRef): OwnTopic[] {
  const own: OwnTopic[] = (item.topics ?? []).map((topic) => ({
    node: topicNode(topic.name),
    weight: OWN_TOPIC,
  }));
  if (self) own.push(topicNode(self.name));
  const catalog = item.number ? catalogProblem(item.number) : undefined;
  if (catalog) own.push({ node: topicNode(catalog.topic), weight: CATALOG_TOPIC });
  return own;
}

/** Title and text, each read once. */
type Read = { title: Analyzed; text: Analyzed };
const read = (item: MatchQuery | MatchItem): Read => ({
  title: analyze(item.title),
  text: analyze(item.text ?? ""),
});
const fieldsOf = ({ title, text }: Read) => [
  { text: title, weight: TITLE_WEIGHT },
  { text, weight: 1 },
];

/**
 * An item's concept vector and how sure it is of it: one weak word ("frequency") is little
 * evidence that two items are about the same thing, even if it is all they share. Its own Topics
 * are evidence.
 */
function conceptsOf(item: MatchQuery | MatchItem, fields: Read, self?: TopicRef) {
  const own = ownTopics(item, self);
  const vector = conceptVector(fieldsOf(fields), own);
  let strongest = 0;
  for (const [id, value] of vector) {
    if (!id.startsWith("topic:") && value > strongest) strongest = value;
  }
  return { vector, sure: own.length ? 1 : Math.min(1, strongest / SURE) };
}

/** What it links to and its Topics: left out of its suggestions. */
const neighbours = (item: MatchQuery | MatchItem) =>
  new Set([...(item.links ?? []), ...(item.topics ?? []).map((topic) => `topic:${topic.id}`)]);

/** Its neighbours in the link graph but Topics, which the same-Topic signal counts. */
const linkedItems = (item: MatchQuery | MatchItem) =>
  new Set((item.links ?? []).filter((link) => !link.startsWith("topic:")));

function jaccard(a: Set<string>, b: Set<string>) {
  if (!a.size || !b.size) return 0;
  let shared = 0;
  for (const value of a) if (b.has(value)) shared++;
  return shared / (a.size + b.size - shared);
}

/** What the ranker reads from an item's words: the same for the same words, so it is kept. */
type Reading = {
  tf: Map<string, number>;
  length: number;
  vector: Map<string, number>;
  sure: number;
  titleGrams: Set<string>;
};
type Doc = Reading & { item: MatchItem };

/**
 * Readings of recent items. While someone types, each request ranks the same rows again and only
 * the query is new. Bounded, and keyed by everything a reading depends on.
 */
const readings = new Map<string, Reading>();
const MAX_READINGS = 5000;

function docOf(item: MatchItem): Doc {
  const topicNames = (item.topics ?? []).map((topic) => topic.name).join("\u0001");
  const key = [item.kind, item.title, item.text ?? "", item.number ?? "", topicNames].join(
    "\u0000",
  );
  let reading = readings.get(key);
  if (!reading) {
    reading = readItem(item);
    if (readings.size >= MAX_READINGS) readings.clear();
    readings.set(key, reading);
  }
  return { ...reading, item };
}

/** Term frequencies over title (counted `TITLE_TF` times) and text, and the concept vector. */
function readItem(item: MatchItem): Reading {
  const fields = read(item);
  const tf = new Map<string, number>();
  let length = 0;
  const add = (words: string[], times: number) => {
    for (const word of words) tf.set(word, (tf.get(word) ?? 0) + times);
    length += words.length * times;
  };
  add(termsOf(fields.title), TITLE_TF);
  add(termsOf(fields.text), 1);
  // A Topic is in itself.
  const self = item.kind === "topic" ? { id: item.id, name: item.title } : undefined;
  return { tf, length, ...conceptsOf(item, fields, self), titleGrams: trigrams(item.title) };
}

type QueryTerm = { word: string; weight: number; idf: number };

/**
 * Query terms with weights (title words count double; an unknown word borrows the closest known
 * spelling) and `ideal`: what an average item holding each of them once would score. Words no item
 * has still count in `ideal` (half), so a query about something nobody wrote about scores low.
 */
function queryTerms(query: Read, df: Map<string, number>, total: number) {
  const weights = new Map<string, number>();
  for (const word of termsOf(query.title))
    weights.set(word, (weights.get(word) ?? 0) + TITLE_WEIGHT);
  for (const word of termsOf(query.text)) weights.set(word, (weights.get(word) ?? 0) + 1);

  const idf = (word: string) => {
    const count = df.get(word) ?? 0;
    return Math.log(1 + (total - count + 0.5) / (count + 0.5));
  };
  let vocabulary: [string, Set<string>][] | null = null;
  let fuzzyLeft = MAX_FUZZY_WORDS;
  const known = new Map<string, number>();
  const unknown: number[] = [];
  for (const [word, raw] of weights) {
    const weight = 1 + Math.log(raw);
    if (df.has(word)) {
      known.set(word, Math.max(known.get(word) ?? 0, weight));
      continue;
    }
    let best: string | null = null;
    let bestScore = FUZZY_MIN;
    if (word.length >= 4 && fuzzyLeft-- > 0) {
      vocabulary ??= [...df.keys()]
        .filter((candidate) => candidate.length >= 3)
        .map((candidate) => [candidate, trigrams(candidate)]);
      const grams = trigrams(word);
      for (const [candidate, candidateGrams] of vocabulary) {
        const score = gramSimilarity(grams, candidateGrams);
        if (score > bestScore) [best, bestScore] = [candidate, score];
      }
    }
    if (best) known.set(best, Math.max(known.get(best) ?? 0, weight * bestScore));
    else unknown.push(weight * idf(word));
  }
  const wanted: QueryTerm[] = [...known.entries()]
    .map(([word, weight]) => ({ word, weight, idf: idf(word) }))
    .sort((a, b) => b.idf * b.weight - a.idf * a.weight || a.word.localeCompare(b.word))
    .slice(0, MAX_QUERY_TERMS);
  const missing = unknown
    .sort((a, b) => b - a)
    .slice(0, MAX_MISSING_WORDS)
    .reduce((sum, value) => sum + value / 2, 0);
  const ideal = wanted.reduce((sum, term) => sum + term.weight * term.idf, 0) + missing;
  return { wanted, ideal };
}

/**
 * Ranks `items` against `query`, best first per kind, at most `limit` each. Leaves out the query
 * itself, what it already links to and its Topics. Pure and deterministic.
 */
export function rankMatches(
  query: MatchQuery,
  items: MatchItem[],
  { limit = 3 }: { limit?: number } = {},
): Record<MatchKind, Match[]> {
  const taken = neighbours(query);
  if (query.self) taken.add(keyOf(query.self));
  const candidates = items.filter((item) => !taken.has(keyOf(item)));

  // Words: BM25 over every candidate.
  const docs = candidates.map(docOf);
  const df = new Map<string, number>();
  let totalLength = 0;
  for (const doc of docs) {
    totalLength += doc.length;
    for (const word of doc.tf.keys()) df.set(word, (df.get(word) ?? 0) + 1);
  }
  const averageLength = totalLength / Math.max(1, docs.length) || 1;
  const queryFields = read(query);
  const { wanted, ideal } = queryTerms(queryFields, df, docs.length);

  const { vector: queryVector, sure: querySure } = conceptsOf(query, queryFields);
  const queryLinked = linkedItems(query);
  const queryTopics = new Set((query.topics ?? []).map((topic) => topic.id));
  const queryGrams = query.title.trim() ? trigrams(query.title) : null;

  const result = Object.fromEntries(MATCH_KINDS.map((kind) => [kind, [] as Match[]])) as Record<
    MatchKind,
    Match[]
  >;
  for (const doc of docs) {
    const { item } = doc;
    let bm25 = 0;
    for (const { word, weight, idf } of wanted) {
      const tf = doc.tf.get(word);
      if (!tf) continue;
      bm25 +=
        weight * idf * ((tf * (K1 + 1)) / (tf + K1 * (1 - B + (B * doc.length) / averageLength)));
    }
    let concepts =
      ((cosine(queryVector, doc.vector) + coverage(queryVector, doc.vector)) / 2) *
      Math.sqrt(querySure * doc.sure);
    // A Topic is one node: how strongly the query's concepts lead to it.
    if (item.kind === "topic") {
      const reached = queryVector.get(topicNode(item.title)) ?? 0;
      concepts = Math.max(concepts, Math.min(1, reached / TOPIC_REACHED));
    }
    const signals: Signals = {
      concepts,
      // The share of what the query says that this item says too.
      words: ideal ? Math.min(1, bm25 / ideal) : 0,
      spelling: queryGrams ? gramSimilarity(queryGrams, doc.titleGrams) : 0,
      graph: jaccard(queryLinked, linkedItems(item)),
      topic: (item.topics ?? []).some((topic) => queryTopics.has(topic.id)) ? 1 : 0,
    };
    // A shared spelling below a third is noise.
    if (signals.spelling < 0.34) signals.spelling = 0;
    const score =
      WEIGHTS.concepts * signals.concepts +
      WEIGHTS.words * signals.words +
      WEIGHTS.spelling * signals.spelling +
      WEIGHTS.graph * signals.graph +
      WEIGHTS.topic * signals.topic;
    if (score < MIN_SCORE) continue;
    result[item.kind].push({ kind: item.kind, id: item.id, title: item.title, score, signals });
  }
  for (const kind of MATCH_KINDS) {
    result[kind].sort(
      (a, b) => b.score - a.score || a.title.localeCompare(b.title) || a.id.localeCompare(b.id),
    );
    result[kind] = result[kind].slice(0, limit);
  }
  return result;
}

/** A chip is offered only above this score, */
export const CHIP_MIN = 0.2;
/** and only at this share of the best one's: a clear winner stands alone. */
const CHIP_SHARE = 0.5;

/** The matches strong enough for a Suggested chip. */
export function chipMatches(matches: Match[], max = 3): Match[] {
  const best = matches[0]?.score ?? 0;
  return matches
    .filter((match) => match.score >= Math.max(CHIP_MIN, best * CHIP_SHARE))
    .slice(0, max);
}

/** The picker's Suggested group leaves out what scores below this share of the best one. */
const PICKER_SHARE = 0.35;

/** The matches for the picker's Suggested group: those not far behind the best one. */
export function pickerMatches(matches: Match[]): Match[] {
  const best = matches[0]?.score ?? 0;
  return matches.filter((match) => match.score >= best * PICKER_SHARE);
}
