import { describe, expect, test } from "bun:test";
import { PAUSE, readingMs, revealMs, typingMs } from "../src/agents-ui";
import { episodes } from "../src/data/agents";

describe("the agents' conversation pacing", () => {
  test("a longer line stays up longer, within bounds", () => {
    expect(readingMs("ok")).toBe(1100);
    expect(readingMs("x".repeat(80))).toBeGreaterThan(readingMs("x".repeat(40)));
    expect(readingMs("x".repeat(1000))).toBe(3800);
  });

  test("a whole conversation plays in under a minute and a half", () => {
    for (const e of episodes) {
      const ms = e.lines.reduce((n, [, text]) => n + typingMs(text) + revealMs(text) + readingMs(text) * PAUSE, 0);
      expect(ms).toBeLessThan(90_000);
    }
  });
});
