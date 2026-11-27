/** Text to terms: Markdown stripped, identifiers split, lowercased, light stemming, stop words out. */

/** The words of a Markdown text: link text, code and headings stay, the syntax goes. */
export function stripMarkdown(markdown: string): string {
  return (
    markdown
      // Fence lines with their language.
      .replace(/^\s*(```|~~~)[^\n]*$/gm, " ")
      // Images and links: their text.
      .replace(/!?\[([^\]]*)\]\([^)]*\)/g, "$1")
      .replace(/https?:\/\/\S+/g, " ")
      // Inline markers: headings, quotes, lists, emphasis, code ticks, tables.
      .replace(/^\s{0,3}(#{1,6}|>|[-*+]|\d+\.)\s+/gm, "")
      .replace(/[*_`~|]+/g, "")
      .replace(/\s+/g, " ")
      .trim()
  );
}

/** Lowercase word parts: camelCase, snake_case and hyphens split; digits stay inside a word. */
export function tokenize(text: string): string[] {
  return scan(text, false).tokens;
}

/** Words whose hyphen joins them to the next part: alone they are stop words ("in-order"). */
const JOINING = new Set(["in", "on", "up", "of", "to", "out", "by"]);

/**
 * One pass over the characters (faster than a chain of regular expressions on long texts).
 * `hyphen[i]`: token i is joined to the next by a hyphen ("level-order").
 */
function scan(text: string, joinStopHyphens: boolean) {
  const tokens: string[] = [];
  const hyphen: boolean[] = [];
  let current = "";
  let previousLower = false;
  const flush = (joined = false) => {
    if (current) {
      tokens.push(current);
      hyphen.push(joined);
    }
    current = "";
  };
  for (let i = 0; i < text.length; i++) {
    const code = text.charCodeAt(i);
    const lower = code >= 97 && code <= 122;
    const upper = code >= 65 && code <= 90;
    const digit = code >= 48 && code <= 57;
    if (lower || upper || digit) {
      // camelCase: a capital after a lowercase letter starts a new part.
      if (upper && previousLower) flush();
      current += upper ? String.fromCharCode(code + 32) : text[i];
      previousLower = lower;
      continue;
    }
    previousLower = false;
    const hyphenated = code === 45 && current !== "" && /[a-z0-9]/i.test(text[i + 1] ?? "");
    if (hyphenated && joinStopHyphens && JOINING.has(current)) continue;
    flush(hyphenated);
  }
  flush();
  return { tokens, hyphen };
}

const stemCache = new Map<string, string>();

/** A small, deterministic suffix stripper: enough to fold plurals and verb forms of DSA words. */
export function stem(word: string): string {
  if (word.length <= 3) return word;
  const known = stemCache.get(word);
  if (known !== undefined) return known;
  const result = strip(word);
  // Bounded: words come from users.
  if (stemCache.size > 50_000) stemCache.clear();
  stemCache.set(word, result);
  return result;
}

function strip(word: string): string {
  let w = word;
  if (w.endsWith("ies") && w.length > 4) w = `${w.slice(0, -3)}y`;
  else if (w.endsWith("sses")) w = w.slice(0, -2);
  else if (w.endsWith("s") && !/[sui]s$/.test(w)) w = w.slice(0, -1);
  if (w.endsWith("ing") && w.length - 3 >= 4) w = w.slice(0, -3);
  else if (w.endsWith("ed") && w.length - 2 >= 3) w = w.slice(0, -2);
  if (w.endsWith("al") && w.length - 2 >= 4) w = w.slice(0, -2);
  if (w.endsWith("e") && w.length - 1 >= 4) w = w.slice(0, -1);
  return w;
}

export const STOP_WORDS = new Set(
  (
    "a about above after again all also am an and any are as at be because been before being " +
    "below between both but by can could did do does doing done down during each else even every " +
    "few for from further get gets got had has have having he her here hers him his how i if in " +
    "into is it its itself just let lets like make makes may me might more most much must my no " +
    "nor not now of off on once one only or other our ours out over own same she should so some " +
    "such than that the their theirs them then there these they this those through thus to too " +
    "under until up upon us use used uses using very via was we were what when where which while " +
    "who whom why will with within without would yet you your yours"
  ).split(" "),
);

/**
 * A text read once: its tokens, their stems, which are stop words, and which are joined to the
 * next by a hyphen.
 */
export type Analyzed = { tokens: string[]; stems: string[]; stop: boolean[]; hyphen: boolean[] };

/**
 * Only the Markdown that would add words: fence languages, link targets, URLs. The rest is
 * punctuation, which the tokenizer skips anyway.
 */
function dropMarkup(text: string): string {
  let out = text;
  if (out.includes("```") || out.includes("~~~")) out = out.replace(/^\s*(```|~~~)[^\n]*$/gm, " ");
  if (out.includes("](")) out = out.replace(/!?\[([^\]]*)\]\([^)]*\)/g, "$1");
  if (out.includes("://")) out = out.replace(/https?:\/\/\S+/g, " ");
  return out;
}

/** Markdown stripped, tokenized and stemmed; "in-order" stays one word. */
export function analyze(text: string): Analyzed {
  const { tokens, hyphen } = scan(dropMarkup(text), true);
  return {
    tokens,
    hyphen,
    stems: tokens.map(stem),
    stop: tokens.map((token) => STOP_WORDS.has(token)),
  };
}

/**
 * The stemmed terms of an analyzed text: hyphenated parts as one term ("level-order" is not about
 * "order"), stop words and single letters or digits left out.
 */
export function termsOf({ tokens, stems, stop, hyphen }: Analyzed): string[] {
  const out: string[] = [];
  for (let i = 0; i < tokens.length; i++) {
    if (hyphen[i]) {
      let word = stems[i];
      while (hyphen[i] && i + 1 < tokens.length) word += stems[++i];
      out.push(word);
    } else if (!stop[i] && tokens[i].length > 1) out.push(stems[i]);
  }
  return out;
}

/** Stemmed terms of a text, stop words and single letters or digits left out. */
export const terms = (text: string): string[] => termsOf(analyze(text));

/** Padded character trigrams of a word's letters and digits. */
export function trigrams(word: string): Set<string> {
  const padded = `  ${word.toLowerCase().replace(/[^a-z0-9]/g, "")} `;
  const grams = new Set<string>();
  for (let i = 0; i + 3 <= padded.length; i++) grams.add(padded.slice(i, i + 3));
  return grams;
}

/** Jaccard similarity of two trigram sets. */
export function gramSimilarity(a: Set<string>, b: Set<string>): number {
  if (!a.size || !b.size) return 0;
  let shared = 0;
  for (const gram of a) if (b.has(gram)) shared++;
  return shared / (a.size + b.size - shared);
}

/** How alike two words or short texts are by spelling (0 to 1). */
export function trigramSimilarity(a: string, b: string): number {
  return gramSimilarity(trigrams(a), trigrams(b));
}
