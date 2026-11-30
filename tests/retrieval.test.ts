import { describe, expect, test } from "bun:test";
import { corpus, projects, roles } from "../src/data/profile";
import { buildIndex, GENERAL, retrieve, search, stem, tokenize } from "../src/retrieval";

const index = buildIndex(corpus());

function topId(query: string): string | undefined {
  return search(index, query)[0]?.doc.id;
}

describe("tokenize", () => {
  test("drops stop words and punctuation, keeps numbers", () => {
    expect(tokenize("What did he build at eBay in 2019?")).toEqual(["build", "ebay", "2019"]);
  });

  test("folds plurals and irregular forms", () => {
    expect(tokenize("agents built proofs")).toEqual(["agent", "build", "proof"]);
    expect(stem("class")).toBe("class");
    expect(stem("libraries")).toBe("library");
  });
});

describe("corpus", () => {
  test("has one passage per project and per role, plus the profile passages", () => {
    const ids = corpus().map((d) => d.id);
    for (const p of projects) expect(ids).toContain(`project:${p.id}`);
    for (const r of roles) expect(ids).toContain(`role:${r.id}`);
    expect(ids).toContain("summary");
    expect(new Set(ids).size).toBe(ids.length);
  });
});

describe("search", () => {
  test("finds the project a question is about", () => {
    expect(topId("Which project puts agents in a fight league?")).toBe("project:afl");
    expect(topId("benchmark where the leaderboard is priced in USDC")).toBe("project:bench");
    expect(topId("penalty shootout with commit reveal")).toBe("project:kicks");
    expect(topId("proof of development pods on Monad")).toBe("project:pod");
    expect(topId("RAG")).toBe("project:portfolio");
    const rust = search(index, "does he have experience with Rust?", 5).map((h) => h.doc.id);
    for (const id of ["project:calchas", "project:kuira", "project:armet"]) expect(rust).toContain(id);
    expect(topId("does he use retrieval augmented generation?")).toBe("project:portfolio");
  });

  test("a question about agent work lands on agent projects, not old jobs", () => {
    const top = search(index, "What has he built for agents?", 3).map((h) => h.doc.id);
    expect(top.every((id) => id.startsWith("project:") || id.startsWith("overview:agents") || id === "summary")).toBe(true);
  });

  test("finds roles by employer", () => {
    expect(topId("What did he do at Nike?")).toBe("role:nike");
  });

  test("finds the education passage", () => {
    expect(topId("Where did he study computer science?")).toBe("education");
  });

  test("returns nothing for a question with no matching words", () => {
    expect(search(index, "zzzz qqqq")).toEqual([]);
    expect(search(index, "the and of")).toEqual([]);
  });

  test("respects the limit and orders by score", () => {
    const hits = search(index, "agents Midnight zero knowledge", 3);
    expect(hits.length).toBe(3);
    const [a, b, c] = hits.map((h) => h.score);
    expect(a!).toBeGreaterThanOrEqual(b!);
    expect(b!).toBeGreaterThanOrEqual(c!);
  });
});

describe("retrieve", () => {
  const ids = (q: string) => retrieve(index, q).map((h) => h.doc.id);

  test("a question about him with nothing to search on gets the general passage", () => {
    for (const q of ["who is he?", "What does he do?", "who are you"]) expect(ids(q)).toEqual([GENERAL]);
  });

  test("him and his name find the passage about him", () => {
    expect(ids("tell me about him")[0]).toBe("summary");
    expect(ids("who is Norm?")[0]).toBe("summary");
  });

  test("a follow-up is searched with the question before it", () => {
    const after = retrieve(index, "is that it?", 5, "does he have experience with Rust?").map((h) => h.doc.id);
    for (const id of ["project:calchas", "project:kuira", "project:armet"]) expect(after).toContain(id);
    expect(retrieve(index, "and how do I reach him?", 5, "what is Bench?").map((h) => h.doc.id)).toContain("contact");
  });

  test("a question with words searches as usual, and finds nothing when nothing matches", () => {
    expect(ids("how can I contact him")[0]).toBe("contact");
    expect(ids("zzqx vlorp")).toEqual([]);
  });
});
