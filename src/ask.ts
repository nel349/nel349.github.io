// Answers a visitor's question. With a Worker configured it streams a model's
// answer grounded in the retrieved passages; without one it returns the best
// matching passages themselves, labelled as such.

import { API_BASE, API_ROUTES } from "./config";
import type { AgentId } from "./data/agents";
import { corpus } from "./data/profile";
import { decodeEvents, type AskEvent, type AskRequest } from "./protocol";
import { buildIndex, search } from "./retrieval";

let localIndex: ReturnType<typeof buildIndex> | undefined;

export const liveAnswers = (): boolean => API_BASE !== "";

export async function* ask(question: string, agent: AgentId | undefined, signal: AbortSignal): AsyncGenerator<AskEvent> {
  if (!liveAnswers()) {
    yield* askOffline(question);
    return;
  }
  const body: AskRequest = agent ? { question, agent } : { question };
  const res = await fetch(`${API_BASE}${API_ROUTES.ask}`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
    signal,
  });
  if (!res.ok || !res.body) {
    const reason = res.status === 429 ? "too many questions, give it a minute." : `the line is busy (${res.status}).`;
    yield { type: "error", message: reason };
    return;
  }
  const reader = res.body.pipeThrough(new TextDecoderStream()).getReader();
  let buffer = "";
  for (;;) {
    const { value, done } = await reader.read();
    if (done) break;
    const { events, rest } = decodeEvents(buffer + value);
    buffer = rest;
    yield* events;
  }
}

export function* askOffline(question: string): Generator<AskEvent> {
  localIndex ??= buildIndex(corpus());
  const hits = search(localIndex, question, 2);
  yield { type: "sources", ids: hits.map((h) => h.doc.id) };
  if (hits.length === 0) {
    yield { type: "text", text: "Nothing in his record matches that. Try projects, experience or contact." };
  } else {
    yield { type: "text", text: hits.map((h) => `${h.doc.title}: ${h.doc.text}`).join("\n\n") };
  }
  yield { type: "done" };
}
