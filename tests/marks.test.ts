import { describe, expect, test } from "bun:test";
import { agents } from "../src/data/agents";
import { MARK_DOTS, markFor, project, sample } from "../src/marks";

describe("the agents' marks", () => {
  test("every agent has a mark that fits in the unit sphere", () => {
    for (const a of agents) {
      const m = markFor(a.id);
      expect(m.length).toBeGreaterThan(MARK_DOTS * 0.9 * 3);
      expect(m.length).toBeLessThanOrEqual(MARK_DOTS * 3);
      for (let k = 0; k < m.length; k += 3) expect(Math.hypot(m[k]!, m[k + 1]!, m[k + 2]!)).toBeLessThanOrEqual(1.0001);
    }
  });

  test("marks differ between agents", () => {
    expect([...markFor("bench").slice(0, 30)]).not.toEqual([...markFor("mandate").slice(0, 30)]);
  });

  test("sampling keeps the shape: the farthest point lands on the sphere", () => {
    const pts = new Float32Array([0, 0, 0, 4, 0, 0, 0, 2, 0]);
    expect([...sample(pts, 3)]).toEqual([0, 0, 0, 1, 0, 0, 0, 0.5, 0]);
  });

  test("projection turns about y and keeps depth between 0 and 1", () => {
    const m = new Float32Array([1, 0, 0]);
    const flat = project(m, 0, 0);
    expect([...flat]).toEqual([1, 0, 0.5]);
    const turned = project(m, Math.PI / 2, 0);
    expect(turned[0]).toBeCloseTo(0);
    expect(turned[2]).toBeCloseTo(0); // a quarter turn takes the point to the back
  });
});
