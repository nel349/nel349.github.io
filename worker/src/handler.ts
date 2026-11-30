// The /v1/ask endpoint: checks the caller, finds the passages that answer the
// question, and streams a grounded answer back as server-sent events.
//
// The model call is passed in as `answer`, so the request rules can be tested
// against this real handler without calling a model.

import { agents, findAgent, type Agent } from "../../src/data/agents";
import { corpus, type Passage } from "../../src/data/profile";
import { MAX_QUESTION } from "../../src/commands";
import { API_ROUTES, encodeEvent, MAX_PREVIOUS_ANSWER, NO_MATCH, type AskEvent, type AskRequest, type Exchange } from "../../src/protocol";
import { buildIndex, retrieve } from "../../src/retrieval";

export interface Env {
  /** Comma-separated origins allowed to call the Worker. */
  readonly ALLOWED_ORIGINS: string;
  /** Which model answers: "workers-ai" (the default, free tier) or "claude". */
  readonly PROVIDER: string;
  /** The Workers AI model id, e.g. @cf/google/gemma-4-26b-a4b-it. */
  readonly AI_MODEL: string;
  readonly AI: Ai;
  /** Only for PROVIDER "claude". */
  readonly CLAUDE_MODEL: string;
  /** A secret, only for PROVIDER "claude": `bunx wrangler secret put ANTHROPIC_API_KEY`. */
  readonly ANTHROPIC_API_KEY?: string;
  readonly ASK_LIMIT: RateLimit;
}

export interface AnswerInput {
  readonly agent: Agent;
  readonly question: string;
  readonly passages: readonly Passage[];
  /** The exchange before this one, shown to the model for context only. */
  readonly previous?: Exchange;
}

/** Yields the answer text in pieces as the model writes it. */
export type AnswerFn = (input: AnswerInput, env: Env, signal: AbortSignal) => AsyncIterable<string>;

// A question, the previous question and its answer, with room for the JSON.
const MAX_BODY_BYTES = 4_096;
const PASSAGES = 5;
const index = buildIndex(corpus());

export async function handle(request: Request, env: Env, answer: AnswerFn): Promise<Response> {
  const origin = request.headers.get("Origin") ?? "";
  const allowed = env.ALLOWED_ORIGINS.split(",").map((o) => o.trim()).filter(Boolean);
  if (!allowed.includes(origin)) return text(403, "origin not allowed");
  const cors = corsHeaders(origin);

  const url = new URL(request.url);
  if (url.pathname !== API_ROUTES.ask) return text(404, "not found", cors);
  if (request.method === "OPTIONS") return new Response(null, { status: 204, headers: cors });
  if (request.method !== "POST") return text(405, "use POST", cors);

  const ip = request.headers.get("CF-Connecting-IP") ?? "unknown";
  const { success } = await env.ASK_LIMIT.limit({ key: ip });
  if (!success) return text(429, "too many questions, try again in a minute", cors);

  const parsed = await readRequest(request);
  if (typeof parsed === "string") return text(400, parsed, cors);

  const agent = findAgent(parsed.agent ?? "norm") ?? agents[0]!;
  const passages = retrieve(index, parsed.question, PASSAGES, parsed.previous?.question).map((h) => h.doc);

  const encoder = new TextEncoder();
  const stream = new ReadableStream<Uint8Array>({
    async start(controller) {
      const send = (e: AskEvent) => controller.enqueue(encoder.encode(encodeEvent(e)));
      send({ type: "sources", ids: passages.map((p) => p.id) });
      if (passages.length === 0) {
        // A model given nothing to quote answers from what it already knows.
        send({ type: "text", text: NO_MATCH });
        send({ type: "done" });
        controller.close();
        return;
      }
      try {
        for await (const piece of answer({ agent, question: parsed.question, passages, ...(parsed.previous ? { previous: parsed.previous } : {}) }, env, request.signal)) {
          send({ type: "text", text: piece });
        }
        send({ type: "done" });
      } catch (err) {
        console.error("ask failed", err);
        send({ type: "error", message: "the agents lost the signal. try again in a moment." });
      } finally {
        controller.close();
      }
    },
  });

  return new Response(stream, {
    headers: { ...cors, "Content-Type": "text/event-stream; charset=utf-8", "Cache-Control": "no-store" },
  });
}

async function readRequest(request: Request): Promise<AskRequest | string> {
  if (!(request.headers.get("Content-Type") ?? "").startsWith("application/json")) return "send JSON";
  const raw = await request.text();
  if (raw.length > MAX_BODY_BYTES) return "request too large";
  let body: unknown;
  try {
    body = JSON.parse(raw);
  } catch {
    return "invalid JSON";
  }
  if (typeof body !== "object" || body === null) return "invalid request";
  const { question, agent, previous } = body as Record<string, unknown>;
  if (typeof question !== "string" || question.trim() === "") return "question is required";
  if (question.length > MAX_QUESTION) return `question must be under ${MAX_QUESTION} characters`;
  const before = readPrevious(previous);
  if (typeof before === "string") return before;
  const found = agent === undefined ? undefined : typeof agent === "string" ? findAgent(agent) : undefined;
  if (agent !== undefined && !found) return "unknown agent";
  return { question: question.trim(), ...(found ? { agent: found.id } : {}), ...(before ? { previous: before } : {}) };
}

function readPrevious(value: unknown): Exchange | undefined | string {
  if (value === undefined) return undefined;
  if (typeof value !== "object" || value === null) return "invalid previous";
  const { question, answer } = value as Record<string, unknown>;
  if (typeof question !== "string" || typeof answer !== "string") return "invalid previous";
  if (question.length > MAX_QUESTION || answer.length > MAX_PREVIOUS_ANSWER) return "previous is too long";
  return { question: question.trim(), answer: answer.trim() };
}

function corsHeaders(origin: string): Record<string, string> {
  return {
    "Access-Control-Allow-Origin": origin,
    "Access-Control-Allow-Methods": "POST, OPTIONS",
    "Access-Control-Allow-Headers": "Content-Type",
    "Access-Control-Max-Age": "86400",
    Vary: "Origin",
  };
}

function text(status: number, message: string, headers: Record<string, string> = {}): Response {
  return new Response(message, { status, headers: { ...headers, "Content-Type": "text/plain; charset=utf-8" } });
}
