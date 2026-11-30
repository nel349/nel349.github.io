// The Workers AI path through the real handler. Only Cloudflare's model is
// stood in: the RunModel call, which records what it was sent.

import { describe, expect, test } from "bun:test";
import { decodeEvents } from "../../src/protocol";
import { handle, type Env } from "../src/handler";
import { findAgent } from "../../src/data/agents";
import { SYSTEM, userTurn } from "../src/prompt";
import { answerText, MAX_ANSWER_TOKENS, modelInput, workersAiAnswer, type RunModel } from "../src/workers-ai";

const SITE = "https://nel349.github.io";
const env: Env = {
  ALLOWED_ORIGINS: SITE,
  PROVIDER: "workers-ai",
  AI_MODEL: "@cf/google/gemma-4-26b-a4b-it",
  AI: {} as Ai,
  CLAUDE_MODEL: "unused",
  ASK_LIMIT: { limit: async () => ({ success: true }) },
};

function request(question: string, agent?: string): Request {
  return new Request("https://ask.example/v1/ask", {
    method: "POST",
    headers: { Origin: SITE, "Content-Type": "application/json", "CF-Connecting-IP": "203.0.113.9" },
    body: JSON.stringify(agent ? { question, agent } : { question }),
  });
}

describe("modelInput", () => {
  test("caps the answer and turns thinking off, so a reasoning model spends its tokens on the answer", () => {
    const messages = [{ role: "user" as const, content: "What is Bench?" }];
    expect(modelInput(messages)).toEqual({ messages, max_tokens: MAX_ANSWER_TOKENS, chat_template_kwargs: { enable_thinking: false } });
  });
});

describe("answerText", () => {
  test("reads both shapes Workers AI models answer in", () => {
    expect(answerText({ response: " Bench is a benchmark. " })).toBe("Bench is a benchmark.");
    expect(answerText({ choices: [{ message: { role: "assistant", content: "Kuira is a mobile SDK." } }] })).toBe("Kuira is a mobile SDK.");
  });

  test("anything else has no text", () => {
    expect(answerText(null)).toBe("");
    expect(answerText({ response: 3 })).toBe("");
    expect(answerText({ choices: [] })).toBe("");
    expect(answerText("plain")).toBe("");
  });
});

describe("/v1/ask on Workers AI", () => {
  test("the model gets the shared rules, the matching passages and the agent, and its answer streams back", async () => {
    const sent: Array<ReadonlyArray<{ role: string; content: string }>> = [];
    const run: RunModel = async (_env, messages) => {
      sent.push(messages);
      return { response: "Mandate gives an agent a spending allowance that the chain enforces." };
    };
    const res = await handle(request("How do his agents stay inside a budget?", "mandate"), env, workersAiAnswer(run));
    const events = decodeEvents(await res.text()).events;

    expect(events[0]).toMatchObject({ type: "sources" });
    expect(events.slice(1)).toEqual([{ type: "text", text: "Mandate gives an agent a spending allowance that the chain enforces." }, { type: "done" }]);
    const [system, user] = sent[0]!;
    expect(system).toEqual({ role: "system", content: SYSTEM });
    expect(user!.content).toContain('<passage id="project:mandate"');
    expect(user!.content).toContain("Answer as mandate.");
    expect(user!.content).toContain("How do his agents stay inside a budget?");
  });

  test("a model that fails, as when the free daily allocation runs out, ends the stream with an error event", async () => {
    const run: RunModel = async () => {
      throw new Error("3036: You have used up your daily free allocation of 10,000 neurons.");
    };
    const events = decodeEvents(await (await handle(request("What is Bench?"), env, workersAiAnswer(run))).text()).events;
    expect(events.at(-1)).toEqual({ type: "error", message: "the agents lost the signal. try again in a moment." });
  });

  test("an empty answer is an error, not a blank line", async () => {
    const run: RunModel = async () => ({ response: "   " });
    const events = decodeEvents(await (await handle(request("What is Bench?"), env, workersAiAnswer(run))).text()).events;
    expect(events.some((e) => e.type === "text")).toBe(false);
    expect(events.at(-1)?.type).toBe("error");
  });
});

describe("userTurn", () => {
  const agent = findAgent("bench")!;
  const passages = [{ id: "project:bench", title: "Bench", text: "A benchmark for AI agents." }];

  test("shows the previous exchange, marked apart from the passages, when there is one", () => {
    const turn = userTurn({ agent, question: "is that it?", passages, previous: { question: "What is Bench?", answer: "A benchmark." } });
    expect(turn).toContain("<previous_question>\nWhat is Bench?\n</previous_question>\n<previous_answer>\nA benchmark.\n</previous_answer>");
    expect(turn.indexOf("</passage>")).toBeLessThan(turn.indexOf("<previous_question>"));
    expect(turn.trimEnd()).toEndWith("<question>\nis that it?\n</question>");
  });

  test("without one, there is no previous block", () => {
    expect(userTurn({ agent, question: "What is Bench?", passages })).not.toContain("previous");
  });

  test("the rules say the previous answer is context, not a source", () => {
    expect(SYSTEM).toContain("It is not a source: facts come only from the passages.");
  });
});
