import { describe, expect, test } from "bun:test";
import { damp, dampVec, shotFor } from "../src/world/camera";
import { PLAZA_RADIUS } from "../src/world/layout";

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

  test("dampVec eases every axis", () => {
    const v = { x: 0, y: 0, z: 0 };
    dampVec(v, { x: 1, y: 2, z: 3 }, 100, 1);
    expect(v.x).toBeCloseTo(1);
    expect(v.y).toBeCloseTo(2);
    expect(v.z).toBeCloseTo(3);
  });
});

describe("shotFor", () => {
  test("the orbit circles the city at a fixed height, looking at the centre", () => {
    for (const t of [0, 10, 100]) {
      const { eye, target } = shotFor({ kind: "orbit" }, t);
      expect(Math.hypot(eye.x, eye.z)).toBeCloseTo(128);
      expect(eye.y).toBe(52);
      expect(target).toEqual({ x: 0, y: 14, z: 0 });
    }
  });

  test("a landmark shot looks out at its tower from inside the clear plaza", () => {
    const mode = { kind: "landmark", x: 0, z: 30, h: 30, angle: Math.PI / 2 } as const;
    const { eye, target } = shotFor(mode, 0);
    expect(target.x).toBe(0);
    expect(target.y).toBeCloseTo(25.5);
    expect(target.z).toBe(30);
    expect(Math.hypot(eye.x, eye.z)).toBeLessThan(PLAZA_RADIUS);
    expect(eye.y).toBeLessThan(target.y); // looking up at it
    expect(Math.hypot(eye.x - target.x, eye.z - target.z)).toBeGreaterThan(35); // the whole tower fits
  });
});
