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
// Text length is normalised gently: a rich passage about a project should not
// lose to a short one that merely mentions it.
const B = 0.4;

// Ranking is BM25F: a passage's title and its text are scored as separate
// fields, each normalised by its own average length, and the title weighs
// more. A question naming a project lands on the passage titled with that name,
// and a short title ("Kuira SDK") beats a longer one that merely contains it.
const TITLE_WEIGHT = 3;
const TITLE_B = 0.75;

interface Field {
  readonly tf: ReadonlyMap<string, number>;
  readonly length: number;
}

export interface Index {
  readonly docs: readonly Passage[];
  readonly titles: readonly Field[];
  readonly bodies: readonly Field[];
  readonly df: ReadonlyMap<string, number>;
  readonly avgTitle: number;
  readonly avgBody: number;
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
    .filter((t) => t.length > 1 && !STOP.has(t))
    .map(stem);
}

// Words a visitor uses for the same idea, folded to one term so a question
// finds passages that use a different word for it.
const SAME: Readonly<Record<string, string>> = {
  built: "build",
  building: "build",
  made: "build",
  make: "build",
  created: "build",
  create: "build",
  shipped: "build",
  ship: "build",
  worked: "work",
  working: "work",
  job: "work",
  employer: "work",
  company: "work",
  him: "norman",
  norm: "norman",
  companie: "work",
  career: "work",
  experience: "work",
  budget: "limit",
  allowance: "limit",
  cap: "limit",
  spending: "spend",
  studied: "study",
  school: "study",
  university: "study",
  degree: "study",
  education: "study",
  reach: "contact",
  email: "contact",
  hire: "contact",
  zk: "zero",
  language: "skill",
  stack: "skill",
};

/** Folds plurals and synonyms so "jobs" finds "worked" and "agents" finds "agent". */
export function stem(word: string): string {
  let w = word;
  if (w.length > 4 && w.endsWith("ies")) w = `${w.slice(0, -3)}y`;
  else if (w.length > 3 && w.endsWith("s") && !w.endsWith("ss")) w = w.slice(0, -1);
  return SAME[w] ?? SAME[word] ?? w;
}

function field(text: string): Field {
  const toks = tokenize(text);
  const tf = new Map<string, number>();
  for (const t of toks) tf.set(t, (tf.get(t) ?? 0) + 1);
  return { tf, length: toks.length };
}

export function buildIndex(docs: readonly Passage[]): Index {
  const titles = docs.map((d) => field(d.title));
  const bodies = docs.map((d) => field(d.text));
  const df = new Map<string, number>();
  docs.forEach((_, i) => {
    for (const t of new Set([...titles[i]!.tf.keys(), ...bodies[i]!.tf.keys()])) df.set(t, (df.get(t) ?? 0) + 1);
  });
  const avg = (fs: readonly Field[]) => fs.reduce((n, f) => n + f.length, 0) / Math.max(fs.length, 1);
  return { docs, titles, bodies, df, avgTitle: avg(titles), avgBody: avg(bodies) };
}

/** Up to `limit` passages with a positive score, best first. */
/** The passage that answers a question about him in general. */
export const GENERAL = "summary";

/**
 * The passages to answer from. A follow-up is searched together with the
 * question before it, so "is that it?" after a question about Rust finds the
 * Rust passages again. A question with no words left to search on, such as
 * "who is he?", is about him in general and gets the general passage.
 */
export function retrieve(index: Index, question: string, limit = 4, earlier?: string): Hit[] {
  const query = earlier ? `${question} ${earlier}` : question;
  if (tokenize(query).length > 0) return search(index, query, limit);
  const general = index.docs.find((d) => d.id === GENERAL);
  return general ? [{ doc: general, score: 0 }] : [];
}

// Words that ask about him in general. In "experience with Rust" the subject
// is Rust, so they are dropped from a question that has other words to search on.
const GENERIC = /\bexperienced?\b/gi;

export function search(index: Index, query: string, limit = 4): Hit[] {
  const specific = tokenize(query.replace(GENERIC, " "));
  const terms = [...new Set(specific.length > 0 ? specific : tokenize(query))];
  if (terms.length === 0) return [];
  const n = index.docs.length;
  const hits: Hit[] = [];
  index.docs.forEach((doc, i) => {
    const title = index.titles[i]!;
    const body = index.bodies[i]!;
    const titleNorm = 1 - TITLE_B + (TITLE_B * title.length) / index.avgTitle;
    const bodyNorm = 1 - B + (B * body.length) / index.avgBody;
    let score = 0;
    for (const term of terms) {
      const df = index.df.get(term);
      if (!df) continue;
      const tf = (TITLE_WEIGHT * (title.tf.get(term) ?? 0)) / titleNorm + (body.tf.get(term) ?? 0) / bodyNorm;
      if (tf === 0) continue;
      const idf = Math.log(1 + (n - df + 0.5) / (df + 0.5));
      score += idf * ((tf * (K1 + 1)) / (tf + K1));
    }
    if (score > 0) hits.push({ doc, score });
  });
  return hits.sort((a, b) => b.score - a.score).slice(0, limit);
}
