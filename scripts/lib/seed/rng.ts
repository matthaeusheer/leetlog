/** Small deterministic helpers: the same seed always gives the same sequence. */

/** FNV-1a: turns a profile name into a 32-bit seed. */
export function hashSeed(text: string): number {
  let hash = 0x811c9dc5;
  for (let i = 0; i < text.length; i++) {
    hash ^= text.charCodeAt(i);
    hash = Math.imul(hash, 0x01000193);
  }
  return hash >>> 0;
}

export type Rng = {
  /** Float in [0, 1). */
  next(): number;
  /** Integer in [min, max], inclusive. */
  int(min: number, max: number): number;
  chance(probability: number): boolean;
  pick<T>(items: readonly T[]): T;
  /** Picks a key by relative weight. */
  weighted<T extends string>(weights: Record<T, number>): T;
  /** `count` distinct integers from [min, max], ascending. */
  sample(min: number, max: number, count: number): number[];
};

/** Mulberry32. */
export function createRng(seed: number): Rng {
  let state = seed >>> 0;
  const next = () => {
    state = (state + 0x6d2b79f5) >>> 0;
    let t = state;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
  const int = (min: number, max: number) => min + Math.floor(next() * (max - min + 1));
  return {
    next,
    int,
    chance: (probability) => next() < probability,
    pick: (items) => items[int(0, items.length - 1)] as (typeof items)[number],
    weighted: (weights) => {
      const entries = Object.entries(weights) as [string, number][];
      const total = entries.reduce((sum, [, weight]) => sum + weight, 0);
      let roll = next() * total;
      for (const [key, weight] of entries) {
        roll -= weight;
        if (roll < 0) return key as keyof typeof weights;
      }
      return entries[entries.length - 1]?.[0] as keyof typeof weights;
    },
    sample: (min, max, count) => {
      const pool = Array.from({ length: max - min + 1 }, (_, i) => min + i);
      const take = Math.min(count, pool.length);
      for (let i = 0; i < take; i++) {
        const j = int(i, pool.length - 1);
        [pool[i], pool[j]] = [pool[j] as number, pool[i] as number];
      }
      return pool.slice(0, take).sort((a, b) => a - b);
    },
  };
}
