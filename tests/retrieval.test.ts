import { describe, expect, test } from "bun:test";
import { corpus, projects, roles } from "../src/data/profile";
import { buildIndex, search, tokenize } from "../src/retrieval";

const index = buildIndex(corpus());

function topId(query: string): string | undefined {
  return search(index, query)[0]?.doc.id;
}

describe("tokenize", () => {
  test("drops stop words and punctuation, keeps numbers", () => {
    expect(tokenize("What did he build at eBay in 2019?")).toEqual(["build", "ebay", "2019"]);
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
