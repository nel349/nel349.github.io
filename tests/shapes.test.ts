import { describe, expect, test } from "bun:test";
import { HALF_EXTENT, POINTS, sculpture, sculptureIds } from "../src/chamber/shapes";
import { FEATURED } from "../src/data/profile";

describe("sculptures", () => {
  test("every featured project has one, and every sculpture is featured", () => {
    expect(sculptureIds().sort()).toEqual([...FEATURED].sort());
  });

  for (const id of sculptureIds()) {
    test(`${id}: ${POINTS} finite points filling the shared box`, () => {
      const pts = sculpture(id);
      expect(pts.length).toBe(POINTS * 3);
      let widest = 0;
      for (const v of pts) {
        expect(Number.isFinite(v)).toBe(true);
        expect(Math.abs(v)).toBeLessThanOrEqual(HALF_EXTENT + 1e-4);
        widest = Math.max(widest, Math.abs(v));
      }
      expect(widest).toBeCloseTo(HALF_EXTENT, 3); // fit() scales the longest side to the box
    });
  }

  test("is deterministic", () => {
    expect(sculpture("afl")).toEqual(sculpture("afl"));
  });

  test("shapes are distinct", () => {
    const a = sculpture("kuira");
    const b = sculpture("bench");
    let diff = 0;
    for (let i = 0; i < a.length; i++) diff += Math.abs(a[i]! - b[i]!);
    expect(diff / a.length).toBeGreaterThan(0.5);
  });

  test("points lie on lines, not in volumes: most sit close to another point", () => {
    // Points on a line are densely packed along it; points filling a volume are
    // spread out. Sample 400 points and count close neighbours among 4,000.
    const pts = sculpture("mandate");
    let near = 0;
    for (let i = 0; i < 400; i++) {
      for (let j = 400; j < 4400; j++) {
        const d = Math.hypot(pts[i * 3]! - pts[j * 3]!, pts[i * 3 + 1]! - pts[j * 3 + 1]!, pts[i * 3 + 2]! - pts[j * 3 + 2]!);
        if (d < 0.08) {
          near++;
          break;
        }
      }
    }
    expect(near / 400).toBeGreaterThan(0.7);
  });

  test("unknown projects fail loudly", () => {
    expect(() => sculpture("nope")).toThrow("no sculpture for nope");
  });
});
