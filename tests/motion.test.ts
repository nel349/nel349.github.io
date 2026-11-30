import { describe, expect, test } from "bun:test";
import { agentFor } from "../src/data/agents";
import { projects } from "../src/data/profile";
import { damp } from "../src/motion";

describe("damp", () => {
  test("moves towards the goal and never overshoots", () => {
    let x = 0;
    for (let i = 0; i < 100; i++) {
      const next = damp(x, 10, 3, 1 / 60);
      expect(next).toBeGreaterThan(x);
      expect(next).toBeLessThan(10);
      x = next;
    }
  });

  test("is frame-rate independent", () => {
    let fast = 0;
    for (let i = 0; i < 120; i++) fast = damp(fast, 1, 2, 1 / 120);
    let slow = 0;
    for (let i = 0; i < 30; i++) slow = damp(slow, 1, 2, 1 / 30);
    expect(fast).toBeCloseTo(slow, 10);
  });
});

describe("agentFor", () => {
  test("every project has a spokesagent, and unknown ones fall back to norm", () => {
    for (const p of projects) expect(agentFor(p.id)).not.toBe(undefined);
    expect(agentFor("bench")).toBe("bench");
    expect(agentFor("nothing")).toBe("norm");
  });
});
