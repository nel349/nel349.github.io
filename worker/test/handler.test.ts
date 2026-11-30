// Runs the real handler. Only the outside services are stood in: Cloudflare's
// rate-limit binding and the model call, which is the `answer` parameter.

import { describe, expect, test } from "bun:test";
import { decodeEvents, NO_MATCH, type AskEvent } from "../../src/protocol";
import { handle, type AnswerFn, type AnswerInput, type Env } from "../src/handler";

const SITE = "https://nel349.github.io";
const URL_ASK = "https://ask.example/v1/ask";

function limiter(allowed: number): RateLimit {
  let used = 0;
  return { limit: async () => ({ success: ++used <= allowed }) };
}

function env(overrides: Partial<Env> = {}): Env {
  return { ALLOWED_ORIGINS: `${SITE}, http://localhost:5173`, PROVIDER: "workers-ai", AI_MODEL: "unused", AI: {} as Ai, CLAUDE_MODEL: "unused", ASK_LIMIT: limiter(100), ...overrides };
}

function recordingAnswer(pieces: string[]): { fn: AnswerFn; calls: AnswerInput[] } {
  const calls: AnswerInput[] = [];
  const fn: AnswerFn = async function* (input) {
    calls.push(input);
    for (const p of pieces) yield p;
  };
  return { fn, calls };
}

function ask(body: unknown, init: { origin?: string; method?: string; type?: string; url?: string } = {}): Request {
  const method = init.method ?? "POST";
  return new Request(init.url ?? URL_ASK, {
    method,
    headers: { Origin: init.origin ?? SITE, "Content-Type": init.type ?? "application/json", "CF-Connecting-IP": "203.0.113.7" },
    ...(method === "POST" ? { body: typeof body === "string" ? body : JSON.stringify(body) } : {}),
  });
}

async function events(res: Response): Promise<AskEvent[]> {
  return decodeEvents(await res.text()).events;
}

describe("/v1/ask", () => {
  test("streams sources, the answer and done, grounded in matching passages", async () => {
    const answer = recordingAnswer(["Bench is ", "a gym for agents."]);
    const res = await handle(ask({ question: "What is Bench?", agent: "bench" }), env(), answer.fn);

    expect(res.status).toBe(200);
    expect(res.headers.get("Content-Type")).toStartWith("text/event-stream");
    expect(res.headers.get("Access-Control-Allow-Origin")).toBe(SITE);
    const got = await events(res);
    const first = got[0];
    if (first?.type !== "sources") throw new Error(`expected sources first, got ${JSON.stringify(first)}`);
    expect(first.ids[0]).toBe("project:bench");
    expect(got.slice(1)).toEqual([
      { type: "text", text: "Bench is " },
      { type: "text", text: "a gym for agents." },
      { type: "done" },
    ]);
    expect(answer.calls[0]!.agent.id).toBe("bench");
    expect(answer.calls[0]!.passages[0]!.id).toBe("project:bench");
  });

  test("when no passage matches, says so without asking the model", async () => {
    const answer = recordingAnswer(["made up"]);
    const got = await events(await handle(ask({ question: "zzqx vlorp" }), env(), answer.fn));
    expect(got).toEqual([{ type: "sources", ids: [] }, { type: "text", text: NO_MATCH }, { type: "done" }]);
    expect(answer.calls).toHaveLength(0);
  });

  test("a follow-up is searched with the question before it, and the model sees that exchange", async () => {
    const answer = recordingAnswer(["More on Bench."]);
    const previous = { question: "What is Bench?", answer: "A benchmark for AI agents." };
    await (await handle(ask({ question: "is that it?", previous }), env(), answer.fn)).text();
    expect(answer.calls[0]!.passages[0]!.id).toBe("project:bench");
    expect(answer.calls[0]!.previous).toEqual(previous);
  });

  test("defaults to the host agent", async () => {
    const answer = recordingAnswer(["hi"]);
    await (await handle(ask({ question: "who is he" }), env(), answer.fn)).text();
    expect(answer.calls[0]!.agent.id).toBe("norm");
  });

  test("a failing model ends the stream with an error event, not a crash", async () => {
    const failing: AnswerFn = async function* () {
      yield "partial ";
      throw new Error("upstream 529");
    };
    const got = await events(await handle(ask({ question: "What is POD?" }), env(), failing));
    expect(got.at(-1)).toEqual({ type: "error", message: "the agents lost the signal. try again in a moment." });
  });

  test("refuses other origins before doing any work", async () => {
    const answer = recordingAnswer([]);
    const res = await handle(ask({ question: "hi" }, { origin: "https://evil.example" }), env(), answer.fn);
    expect(res.status).toBe(403);
    expect(res.headers.get("Access-Control-Allow-Origin")).toBeNull();
    expect(answer.calls).toHaveLength(0);
  });

  test("answers the CORS preflight", async () => {
    const res = await handle(ask(null, { method: "OPTIONS" }), env(), recordingAnswer([]).fn);
    expect(res.status).toBe(204);
    expect(res.headers.get("Access-Control-Allow-Methods")).toContain("POST");
  });

  test("only serves the ask route with POST", async () => {
    expect((await handle(ask({ question: "hi" }, { url: "https://ask.example/other" }), env(), recordingAnswer([]).fn)).status).toBe(404);
    expect((await handle(ask(null, { method: "GET" }), env(), recordingAnswer([]).fn)).status).toBe(405);
  });

  test("rate limits per visitor", async () => {
    const e = env({ ASK_LIMIT: limiter(1) });
    expect((await handle(ask({ question: "one" }), e, recordingAnswer(["a"]).fn)).status).toBe(200);
    expect((await handle(ask({ question: "two" }), e, recordingAnswer(["b"]).fn)).status).toBe(429);
  });

  test("rejects bad bodies with a reason", async () => {
    const cases: Array<[unknown, string?]> = [
      ["not json"],
      [{}],
      [{ question: "   " }],
      [{ question: "x".repeat(501) }],
      [{ question: "hi", agent: "nobody" }],
      [{ question: "hi" }, "text/plain"],
      [{ question: "y".repeat(3000) }],
      [{ question: "z".repeat(400), previous: { question: "q".repeat(400), answer: "a".repeat(4000) } }],
      [{ question: "hi", previous: "what is Bench?" }],
      [{ question: "hi", previous: { question: "what is Bench?" } }],
      [{ question: "hi", previous: { question: "what is Bench?", answer: "b".repeat(1201) } }],
    ];
    for (const [body, type] of cases) {
      const res = await handle(ask(body, type ? { type } : {}), env(), recordingAnswer([]).fn);
      expect(res.status).toBe(400);
      expect((await res.text()).length).toBeGreaterThan(0);
    }
  });
});
