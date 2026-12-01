import { describe, expect, test } from "bun:test";
import { ARC_EXPLORER, featured } from "../src/data/profile";

const withRuns = featured().filter((p) => p.feature?.run);

describe("run logs on the featured work", () => {
  test("Bench and Mandate have one", () => {
    expect(withRuns.map((p) => p.id)).toEqual(["bench", "mandate"]);
  });

  test("each says what it ran on, as its project's facts do", () => {
    for (const p of withRuns) {
      const chains = p.feature!.facts.find(([k]) => k === "Chain")![1];
      expect(chains).toContain(p.feature!.run!.where.replace(/^Arc /, ""));
    }
  });

  test("Bench's run is its first record, linked to that transaction on the explorer", () => {
    const bench = withRuns.find((p) => p.id === "bench")!;
    const text = bench.body.join(" ");
    expect(text).toContain("agent #2419 solved Toll for 0.02 USDC");
    const record = bench.feature!.run!.steps.find((s) => s.verb === "record")!;
    expect(record.href).toMatch(new RegExp(`^${ARC_EXPLORER}/tx/0x[0-9a-f]{64}$`));
    const hash = record.href!.split("/").pop()!;
    expect(record.result).toBe(`tx ${hash.slice(0, 6)}…${hash.slice(-4)} ↗`);
  });

  test("Mandate's run ends with the chain refusing a payment over the limit, as its body says", () => {
    const mandate = withRuns.find((p) => p.id === "mandate")!;
    expect(mandate.body.join(" ")).toContain("the chain rejects any payment that goes over it");
    const last = mandate.feature!.run!.steps.at(-1)!;
    expect(last.ok).toBe(false);
    expect(last.result).toContain("refused by the chain");
  });
});
