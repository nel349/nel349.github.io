import { describe, expect, test } from "bun:test";
import { FIGHTERS, MAX_ROUNDS, ROUNDS, anotherRound, commit, encode, pickFighters, randomMove, score, verify, type Move } from "../src/fight";
import { rng } from "../src/rng";

const move = (attack: Move["attack"], guard: Move["guard"], salt = "00ff"): Move => ({ attack, guard, salt });

describe("hidden moves", () => {
  test("a commitment is the SHA-256 of the move and its salt", async () => {
    const m = move("high", "low", "abc123");
    expect(encode(m)).toBe("high:low:abc123");
    // sha256("high:low:abc123"), worked out independently with Bun's hasher.
    expect(await commit(m)).toBe(new Bun.CryptoHasher("sha256").update("high:low:abc123").digest("hex"));
  });

  test("a reveal counts only if it matches what was committed", async () => {
    const m = move("mid", "mid", "1a2b");
    const c = await commit(m);
    expect(await verify(m, c)).toBe(true);
    expect(await verify({ ...m, attack: "low" }, c)).toBe(false);
    expect(await verify({ ...m, salt: "1a2c" }, c)).toBe(false);
  });

  test("an attack lands unless it meets a guard at the same height", () => {
    expect(score(move("high", "low"), move("low", "high"))).toEqual([0, 0]);
    expect(score(move("high", "mid"), move("mid", "low"))).toEqual([1, 0]);
    expect(score(move("low", "high"), move("low", "high"))).toEqual([1, 1]);
  });

  test("random moves use only the three heights, with a 16-byte salt", () => {
    const r = rng(5);
    for (let i = 0; i < 200; i++) {
      const m = randomMove(r);
      expect(["high", "mid", "low"]).toContain(m.attack);
      expect(["high", "mid", "low"]).toContain(m.guard);
      expect(m.salt).toMatch(/^[0-9a-f]{32}$/);
    }
  });
});

describe("how long a fight lasts", () => {
  test("three rounds, then sudden death while tied, up to the limit", () => {
    expect(anotherRound(ROUNDS, 0, 3)).toBe(true);
    expect(anotherRound(ROUNDS + 1, 2, 1)).toBe(false);
    expect(anotherRound(ROUNDS + 1, 2, 2)).toBe(true);
    expect(anotherRound(MAX_ROUNDS, 4, 4)).toBe(true);
    expect(anotherRound(MAX_ROUNDS + 1, 5, 5)).toBe(false);
  });
});

describe("who fights", () => {
  test("two named fighters, with or without @ and vs", () => {
    expect(pickFighters(["@bench", "vs", "POD"])).toEqual({ kind: "ok", a: "bench", b: "pod" });
  });

  test("one named fighter gets a random rival, never itself or the referee", () => {
    const r = rng(9);
    for (let i = 0; i < 100; i++) {
      const p = pickFighters(["kuira"], r);
      if (p.kind !== "ok") throw new Error(p.message);
      expect(p.a).toBe("kuira");
      expect(p.b).not.toBe("kuira");
      expect(FIGHTERS).toContain(p.b);
    }
  });

  test("none named: two different fighters, never norm", () => {
    const r = rng(3);
    for (let i = 0; i < 100; i++) {
      const p = pickFighters([], r);
      if (p.kind !== "ok") throw new Error(p.message);
      expect(p.a).not.toBe(p.b);
      expect([p.a, p.b]).not.toContain("norm");
    }
  });

  test("refuses the referee, strangers, a fighter against itself and a crowd", () => {
    expect(pickFighters(["norm", "pod"]).kind).toBe("error");
    expect(pickFighters(["godzilla"]).kind).toBe("error");
    expect(pickFighters(["pod", "pod"]).kind).toBe("error");
    expect(pickFighters(["pod", "bench", "afl"]).kind).toBe("error");
  });
});
