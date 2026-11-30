import { describe, expect, test } from "bun:test";
import { MAX_QUESTION, parse } from "../src/commands";

describe("parse", () => {
  test("blank lines are empty, not errors", () => {
    expect(parse("   ")).toEqual({ kind: "empty" });
  });

  test("simple commands, case-insensitive, with aliases", () => {
    expect(parse("WHOAMI")).toEqual({ kind: "whoami" });
    expect(parse("resume")).toEqual({ kind: "experience" });
    expect(parse("?")).toEqual({ kind: "help" });
    expect(parse("cls")).toEqual({ kind: "clear" });
  });

  test("projects with and without a filter", () => {
    expect(parse("ls")).toEqual({ kind: "projects", filter: "all" });
    expect(parse("projects zk")).toEqual({ kind: "projects", filter: "zk" });
    expect(parse("projects cats").kind).toBe("error");
  });

  test("open matches an id or the start of a name, ignoring punctuation", () => {
    expect(parse("open bench")).toEqual({ kind: "open", projectId: "bench" });
    expect(parse("cd Midnight Kicks")).toEqual({ kind: "open", projectId: "kicks" });
    expect(parse("open AFL:")).toEqual({ kind: "open", projectId: "afl" });
    expect(parse("open nothing-here").kind).toBe("error");
    expect(parse("open").kind).toBe("error");
  });

  test("agents takes an optional positive episode number", () => {
    expect(parse("agents")).toEqual({ kind: "agents", episode: undefined });
    expect(parse("talk 2")).toEqual({ kind: "agents", episode: 2 });
    expect(parse("agents 0").kind).toBe("error");
    expect(parse("agents two").kind).toBe("error");
  });

  test("ask keeps the question and an optional @agent", () => {
    expect(parse("ask what is POD?")).toEqual({ kind: "ask", agent: undefined, question: "what is POD?" });
    expect(parse("ask @Bench how are agents scored?")).toEqual({ kind: "ask", agent: "bench", question: "how are agents scored?" });
  });

  test("ask rejects unknown agents, empty and overlong questions", () => {
    expect(parse("ask @nobody hi").kind).toBe("error");
    expect(parse("ask").kind).toBe("error");
    expect(parse("ask @pod").kind).toBe("error");
    expect(parse(`ask ${"x".repeat(MAX_QUESTION + 1)}`).kind).toBe("error");
  });

  test("unknown commands say so", () => {
    expect(parse("sudo rm -rf /")).toEqual({ kind: "error", message: "command not found: sudo. type help" });
  });
});
