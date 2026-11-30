import { describe, expect, test } from "bun:test";
import { askOffline } from "../src/ask";

describe("askOffline", () => {
  test("answers from the best matching passages, sources first", () => {
    const events = [...askOffline("What is Bench?")];
    expect(events[0]).toMatchObject({ type: "sources" });
    const first = events[0];
    if (first?.type !== "sources") throw new Error("sources first");
    expect(first.ids[0]).toBe("project:bench");
    const text = events.find((e) => e.type === "text");
    expect(text?.type === "text" && text.text.startsWith("Bench:")).toBe(true);
    expect(events.at(-1)).toEqual({ type: "done" });
  });

  test("says so when nothing matches", () => {
    const events = [...askOffline("qqqq zzzz")];
    expect(events).toEqual([
      { type: "sources", ids: [] },
      { type: "text", text: "Nothing in his record matches that. Try projects, experience or contact." },
      { type: "done" },
    ]);
  });
});
