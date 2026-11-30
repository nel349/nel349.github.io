import { describe, expect, test } from "bun:test";
import { projects } from "../src/data/profile";
import { BLOCK, PLAZA_RADIUS, STREET, planCity, rng, streetLoop, type Tower } from "../src/world/layout";

const ids = projects.map((p) => p.id);
const plan = planCity(ids);

function footprintOverlaps(a: Tower, b: Tower): boolean {
  return Math.abs(a.x - b.x) < (a.w + b.w) / 2 && Math.abs(a.z - b.z) < (a.d + b.d) / 2;
}

describe("rng", () => {
  test("is deterministic per seed and stays in [0, 1)", () => {
    const a = rng(7);
    const b = rng(7);
    const xs = Array.from({ length: 1000 }, () => a());
    expect(xs).toEqual(Array.from({ length: 1000 }, () => b()));
    expect(xs.every((x) => x >= 0 && x < 1)).toBe(true);
    expect(rng(8)()).not.toBe(rng(7)());
  });
});

describe("planCity", () => {
  test("builds the same city every time", () => {
    expect(planCity(ids)).toEqual(plan);
  });

  test("has one landmark per project, in order, on the ring", () => {
    expect(plan.landmarks.map((l) => l.projectId)).toEqual(ids);
    for (const l of plan.landmarks) expect(Math.hypot(l.x, l.z)).toBeCloseTo(30, 5);
  });

  test("keeps the plaza clear", () => {
    for (const t of plan.towers) expect(Math.hypot(t.x, t.z)).toBeGreaterThan(PLAZA_RADIUS);
  });

  test("never puts a tower on a street", () => {
    const half = STREET / 2;
    for (const t of plan.towers) {
      for (const s of plan.streets) {
        expect(Math.abs(t.x - s) - t.w / 2).toBeGreaterThanOrEqual(half - 1e-9);
        expect(Math.abs(t.z - s) - t.d / 2).toBeGreaterThanOrEqual(half - 1e-9);
      }
    }
  });

  test("towers don't overlap each other or a landmark", () => {
    const all: Tower[] = [...plan.towers, ...plan.landmarks];
    for (let i = 0; i < all.length; i++) {
      for (let j = i + 1; j < all.length; j++) expect(footprintOverlaps(all[i]!, all[j]!)).toBe(false);
    }
  });

  test("is a real city: hundreds of towers with varied heights", () => {
    expect(plan.towers.length).toBeGreaterThan(200);
    const heights = plan.towers.map((t) => t.h);
    expect(Math.max(...heights) - Math.min(...heights)).toBeGreaterThan(25);
  });
});

describe("streetLoop", () => {
  test("walks the four corners of a block along street lines", () => {
    const loop = streetLoop(plan, 2, 3);
    expect(loop).toHaveLength(4);
    for (const [x, z] of loop) {
      expect(plan.streets).toContain(x);
      expect(plan.streets).toContain(z);
    }
    expect(loop[1]![0] - loop[0]![0]).toBe(BLOCK);
  });
});
