import { describe, expect, test } from "bun:test";
import { parse } from "../src/commands";
import { addressee, MAX_SUGGESTIONS, suggestions } from "../src/palette";

describe("suggestions", () => {
  test("before anything is typed, the starters", () => {
    expect(suggestions("  ").map((s) => s.run)).toEqual(["agents 1", "fight", "projects agents", "open bench", "experience", "help"]);
  });

  test("a question comes first, as an ask, addressed to whoever was named", () => {
    expect(suggestions("how do the fights work")[0]).toEqual({ run: "how do the fights work", about: "ask norm, in the agents terminal" });
    expect(suggestions("@afl how do the fights work")[0]).toEqual({ run: "@afl how do the fights work", about: "ask afl, in the agents terminal" });
  });

  test("a command comes first as itself, then the commands that start with it", () => {
    const runs = suggestions("open b").map((s) => s.run);
    expect(runs[0]).toBe("open b");
    expect(runs).toContain("open bench");
  });

  test("a mistyped command is not offered as something to run", () => {
    expect(suggestions("projects cats").some((s) => s.run === "projects cats")).toBe(false);
  });

  test("commands that start with the text come before ones that only contain it", () => {
    const runs = suggestions("fi").map((s) => s.run);
    expect(runs.slice(0, 3)).toEqual(["fi", "fight", "fight kuira"]);
  });

  test("matches the description too, so a word finds its command", () => {
    expect(suggestions("email").map((s) => s.run)).toContain("contact");
  });

  test("never more than the limit, never the same command twice, and every row runs", () => {
    for (const text of ["", "a", "o", "open", "fight", "agents", "p", "zk", "@kuira what is it"]) {
      const out = suggestions(text);
      expect(out.length).toBeLessThanOrEqual(MAX_SUGGESTIONS);
      expect(new Set(out.map((s) => s.run)).size).toBe(out.length);
      for (const s of out) expect(["error", "empty"]).not.toContain(parse(s.run).kind);
    }
  });
});

describe("addressee", () => {
  test("the named agent, else the host", () => {
    expect(addressee("@mandate how is the limit enforced?")).toBe("mandate");
    expect(addressee("what is Kuira?")).toBe("norm");
    expect(addressee("fight")).toBe("norm");
    expect(addressee("@nobody hi")).toBe("norm");
  });
});
