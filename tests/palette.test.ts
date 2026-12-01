import { describe, expect, test } from "bun:test";
import { parse } from "../src/commands";
import { pickFighters } from "../src/fight";
import { addressee, destination, MAX_SUGGESTIONS, suggestions } from "../src/palette";

describe("suggestions", () => {
  test("before anything is typed, the starters", () => {
    expect(suggestions("  ").map((s) => s.run)).toEqual(["agents 1", "fight", "projects agents", "open bench", "experience", "help"]);
  });

  test("a question comes first, as an ask, addressed to whoever was named", () => {
    expect(suggestions("how do the fights work")[0]).toEqual({ run: "how do the fights work", about: "ask norm, in the agents terminal" });
    expect(suggestions("@afl how do the fights work")[0]).toEqual({ run: "@afl how do the fights work", about: "ask afl, in the agents terminal" });
  });

  test("a question to an agent is followed by that agent's project and fight", () => {
    const runs = suggestions("@afl how do the fights work").map((s) => s.run);
    expect(runs.slice(0, 3)).toEqual(["@afl how do the fights work", "open afl", "fight afl"]);
    expect(suggestions("@mandate how is the limit enforced?").map((s) => s.run)).toContain("open mandate");
  });

  test("a command comes first as itself, then the commands that start with it", () => {
    const runs = suggestions("open b").map((s) => s.run);
    expect(runs[0]).toBe("open b");
    expect(runs).toContain("open bench");
  });

  test("a mistyped command is not offered as something to run", () => {
    expect(suggestions("projects cats").some((s) => s.run === "projects cats")).toBe(false);
  });

  test("a fight half typed is not offered, but the fight it is becoming is, first", () => {
    const runs = suggestions("fight af").map((s) => s.run);
    expect(runs).not.toContain("fight af");
    expect(runs[0]).toBe("fight afl");
    expect(suggestions("fight afl kuira")[0]!.run).toBe("fight afl kuira");
  });

  test("commands that start with the text come before ones that only contain it", () => {
    const runs = suggestions("fi").map((s) => s.run);
    expect(runs.slice(0, 3)).toEqual(["fi", "fight", "fight kuira"]);
  });

  test("matches the description too, so a word finds its command", () => {
    expect(suggestions("email").map((s) => s.run)).toContain("contact");
  });

  test("never more than the limit, never the same command twice, and every row runs", () => {
    for (const text of ["", "a", "o", "open", "fight", "fight af", "fight afl k", "agents", "p", "zk", "@kuira what is it"]) {
      const out = suggestions(text);
      expect(out.length).toBeLessThanOrEqual(MAX_SUGGESTIONS);
      expect(new Set(out.map((s) => s.run)).size).toBe(out.length);
      for (const s of out) {
        const cmd = parse(s.run);
        expect(["error", "empty"]).not.toContain(cmd.kind);
        if (cmd.kind === "fight") expect(pickFighters(cmd.args).kind).toBe("ok");
      }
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

describe("destination", () => {
  test("a featured project opens its case study straight away", () => {
    expect(destination("open bench")).toEqual({ kind: "go", href: "#/work/bench" });
    expect(destination("cd afl")).toEqual({ kind: "go", href: "#/work/afl" });
  });

  test("a project without a case study prints in the terminal, which comes into view", () => {
    expect(destination("open calchas")).toEqual({ kind: "terminal", show: true });
  });

  test("questions and other commands run in the terminal, which comes into view", () => {
    for (const line of ["what is Kuira?", "@mandate how is the limit enforced?", "fight", "experience", "projects zk", "agents 2"]) expect(destination(line)).toEqual({ kind: "terminal", show: true });
  });

  test("the tour and draw run in the terminal but stay at the 3D panel", () => {
    expect(destination("tour")).toEqual({ kind: "terminal", show: false });
    expect(destination("draw afl")).toEqual({ kind: "terminal", show: false });
  });

  test("every featured project can be drawn from the bar", () => {
    expect(suggestions("draw").map((s) => s.run)).toContain("draw bench");
  });
});
