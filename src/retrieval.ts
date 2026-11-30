// BM25 search over the profile passages. The corpus is a few dozen short
// passages, so an in-memory index beats a vector store: no embeddings to keep
// in sync, nothing to download, and the browser and the Worker rank the same way.

import type { Passage } from "./data/profile";

const STOP = new Set(
  "a an and are as at be by did do does for from has have he his how i in is it its me my of on or so that the their them they this to was what when where which who why will with you your about can tell".split(
    " ",
  ),
);

const K1 = 1.4;
const B = 0.75;

export interface Index {
  readonly docs: readonly Passage[];
  /** Term frequencies per passage. */
  readonly tf: readonly ReadonlyMap<string, number>[];
  readonly lengths: readonly number[];
  readonly df: ReadonlyMap<string, number>;
  readonly avgLen: number;
}

export interface Hit {
  readonly doc: Passage;
  readonly score: number;
}

export function tokenize(text: string): string[] {
  return text
    .toLowerCase()
    .normalize("NFKD")
    .replace(/[^a-z0-9\s-]/g, " ")
    .split(/[\s-]+/)
    .filter((t) => t.length > 1 && !STOP.has(t));
}

export function buildIndex(docs: readonly Passage[]): Index {
  const df = new Map<string, number>();
  const tf: Map<string, number>[] = [];
  const lengths: number[] = [];
  for (const d of docs) {
    // The title counts twice: a question naming a project should land on it.
    const toks = tokenize(`${d.title} ${d.title} ${d.text}`);
    const counts = new Map<string, number>();
    for (const t of toks) counts.set(t, (counts.get(t) ?? 0) + 1);
    for (const t of counts.keys()) df.set(t, (df.get(t) ?? 0) + 1);
    tf.push(counts);
    lengths.push(toks.length);
  }
  const avgLen = lengths.reduce((n, l) => n + l, 0) / Math.max(docs.length, 1);
  return { docs, tf, lengths, df, avgLen };
}

/** Up to `limit` passages with a positive score, best first. */
export function search(index: Index, query: string, limit = 4): Hit[] {
  const terms = [...new Set(tokenize(query))];
  if (terms.length === 0) return [];
  const n = index.docs.length;
  const hits: Hit[] = [];
  index.docs.forEach((doc, i) => {
    const counts = index.tf[i]!;
    const len = index.lengths[i]!;
    let score = 0;
    for (const term of terms) {
      const tf = counts.get(term);
      const df = index.df.get(term);
      if (!tf || !df) continue;
      const idf = Math.log(1 + (n - df + 0.5) / (df + 0.5));
      score += idf * ((tf * (K1 + 1)) / (tf + K1 * (1 - B + (B * len) / index.avgLen)));
    }
    if (score > 0) hits.push({ doc, score });
  });
  return hits.sort((a, b) => b.score - a.score).slice(0, limit);
}
