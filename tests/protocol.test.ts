import { describe, expect, test } from "bun:test";
import { decodeEvents, encodeEvent, type AskEvent } from "../src/protocol";

describe("SSE protocol", () => {
  test("round-trips every event type", () => {
    const sent: AskEvent[] = [
      { type: "sources", ids: ["project:bench", "summary"] },
      { type: "text", text: "Bench is a gym\nfor agents." },
      { type: "error", message: "rate limited" },
      { type: "done" },
    ];
    const { events, rest } = decodeEvents(sent.map(encodeEvent).join(""));
    expect(events).toEqual(sent);
    expect(rest).toBe("");
  });

  test("keeps a partial event for the next chunk", () => {
    const whole = encodeEvent({ type: "text", text: "hello" }) + encodeEvent({ type: "done" });
    const cut = whole.length - 5;
    const first = decodeEvents(whole.slice(0, cut));
    expect(first.events).toEqual([{ type: "text", text: "hello" }]);
    const second = decodeEvents(first.rest + whole.slice(cut));
    expect(second.events).toEqual([{ type: "done" }]);
  });

  test("drops malformed and unknown events", () => {
    const raw = "data: not json\n\n" + 'data: {"type":"text","text":5}\n\n' + 'data: {"type":"shout"}\n\n' + ": comment\n\n" + encodeEvent({ type: "done" });
    expect(decodeEvents(raw).events).toEqual([{ type: "done" }]);
  });
});
