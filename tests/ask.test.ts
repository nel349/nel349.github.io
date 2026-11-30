import { describe, expect, test } from "bun:test";
import { askOffline, fallBack, type AnswerEvent } from "../src/ask";
import type { AskEvent } from "../src/protocol";

describe("askOffline", () => {
  test("answers from the best matching passages, sources first", () => {
    const events = [...askOffline("What is Bench?")];
    expect(events[0]).toMatchObject({ type: "sources" });
    const first = events[0];
    if (first?.type !== "sources") throw new Error("sources first");
    expect(first.ids[0]).toBe("project:bench");
    const text = events.find((e) => e.type === "text");
    expect(text?.type === "text" && text.text.startsWith("Bench. A benchmark for AI agents that records what each solve cost.")).toBe(true);
    expect(events.at(-1)).toEqual({ type: "done" });
  });

  test("a broad question gets the whole overview: every employer, not just the first", () => {
    const text = [...askOffline("Where has he worked?")].find((e) => e.type === "text");
    if (text?.type !== "text") throw new Error("no answer");
    for (const org of ["Midnight Foundation", "MobWeb3", "eBay", "Nike", "Mutual Mobile"]) expect(text.text).toContain(org);
  });

  test("says so when nothing matches", () => {
    const events = [...askOffline("qqqq zzzz")];
    expect(events).toEqual([
      { type: "sources", ids: [] },
      { type: "text", text: "Nothing on this page matches that. Try asking about a project, a job or how to reach him." },
      { type: "done" },
    ]);
  });
});

describe("askOffline follow-ups", () => {
  test("a follow-up quotes the passages about the question before it", () => {
    const first = [...askOffline("is that it?", "What is Bench?")][0];
    if (first?.type !== "sources") throw new Error("expected sources first");
    expect(first.ids[0]).toBe("project:bench");
  });
});

describe("fallBack: a live answer that fails before it starts comes from the page", () => {
  async function collect(events: AskEvent[]): Promise<AnswerEvent[]> {
    async function* source() {
      yield* events;
    }
    const out: AnswerEvent[] = [];
    for await (const e of fallBack(source(), "What is Bench?")) out.push(e);
    return out;
  }

  test("a live answer passes through untouched", async () => {
    const live: AskEvent[] = [{ type: "sources", ids: ["project:bench"] }, { type: "text", text: "Bench is a benchmark." }, { type: "done" }];
    expect(await collect(live)).toEqual(live);
  });

  test("an error before any text: say so, then answer from the page", async () => {
    const out = await collect([{ type: "sources", ids: ["project:bench"] }, { type: "error", message: "the agents lost the signal. try again in a moment." }]);
    expect(out[0]).toEqual({ type: "offline" });
    expect(out.slice(1)).toEqual([...askOffline("What is Bench?")]);
  });

  test("a rate limit is passed on, not papered over", async () => {
    expect(await collect([{ type: "error", message: "too many questions, give it a minute." }])).toEqual([{ type: "error", message: "too many questions, give it a minute." }]);
  });

  test("an error after the answer started stays an error", async () => {
    const out = await collect([{ type: "sources", ids: [] }, { type: "text", text: "Bench is" }, { type: "error", message: "the agents lost the signal. try again in a moment." }]);
    expect(out.at(-1)).toEqual({ type: "error", message: "the agents lost the signal. try again in a moment." });
    expect(out.some((e) => e.type === "offline")).toBe(false);
  });
});
