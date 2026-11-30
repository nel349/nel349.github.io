// Answers a visitor's question. With a Worker configured it streams a model's
// answer grounded in the retrieved passages; without one it returns the best
// matching passages themselves, labelled as such.

import { API_BASE, API_ROUTES } from "./config";
import type { AgentId } from "./data/agents";
import { corpus } from "./data/profile";
import { decodeEvents, MAX_PREVIOUS_ANSWER, NO_MATCH, type AskEvent, type AskRequest, type Exchange } from "./protocol";
import { buildIndex, retrieve } from "./retrieval";

let localIndex: ReturnType<typeof buildIndex> | undefined;

export const liveAnswers = (): boolean => API_BASE !== "";

/** What `ask` yields: the Worker's events, plus `offline` when it answers from the page instead. */
export type AnswerEvent = AskEvent | { readonly type: "offline" };

/** `previous` is the exchange before this question, so a follow-up has context. */
export async function* ask(question: string, agent: AgentId | undefined, signal: AbortSignal, previous?: Exchange): AsyncGenerator<AnswerEvent> {
  if (!liveAnswers()) {
    yield* askOffline(question, previous?.question);
    return;
  }
  yield* fallBack(live(question, agent, signal, previous), question, previous?.question);
}

/**
 * Passes live events through, but if the live answer fails before it has said
 * anything (the model's free allowance used up, the Worker unreachable), says
 * so and answers from the page instead. A failure mid-answer stays an error.
 */
export async function* fallBack(events: AsyncIterable<AskEvent>, question: string, earlier?: string): AsyncGenerator<AnswerEvent> {
  let spoke = false;
  const held: AskEvent[] = [];
  try {
    for await (const e of events) {
      if (e.type === "error" && !spoke) {
        if (e.message.startsWith("too many questions")) {
          yield e;
          return;
        }
        yield { type: "offline" };
        yield* askOffline(question, earlier);
        return;
      }
      if (e.type === "sources" && !spoke) {
        held.push(e);
        continue;
      }
      if (!spoke) yield* held;
      spoke = true;
      yield e;
    }
  } catch (err) {
    if (spoke || (err instanceof DOMException && err.name === "AbortError")) throw err;
    yield { type: "offline" };
    yield* askOffline(question, earlier);
  }
}

async function* live(question: string, agent: AgentId | undefined, signal: AbortSignal, previous?: Exchange): AsyncGenerator<AskEvent> {
  const body: AskRequest = {
    question,
    ...(agent ? { agent } : {}),
    ...(previous ? { previous: { question: previous.question, answer: previous.answer.slice(0, MAX_PREVIOUS_ANSWER) } } : {}),
  };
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

export function* askOffline(question: string, earlier?: string): Generator<AskEvent> {
  localIndex ??= buildIndex(corpus());
  const hits = retrieve(localIndex, question, 3, earlier);
  yield { type: "sources", ids: hits.map((h) => h.doc.id) };
  if (hits.length === 0) {
    yield { type: "text", text: NO_MATCH };
  } else {
    // An overview answers the question on its own; otherwise quote the opening
    // line of each matching passage.
    const top = hits[0]!.doc;
    const text = top.id.startsWith("overview:") ? top.text : hits.map((h) => `${h.doc.title}. ${firstSentence(h.doc.text, h.doc.title)}`).join("\n\n");
    yield { type: "text", text };
  }
  yield { type: "done" };
}

/** The passage's first sentence, without the title it usually repeats. */
function firstSentence(text: string, title: string): string {
  const body = text.startsWith(`${title}:`) ? text.slice(title.length + 1).trim() : text;
  const end = body.search(/[.!?](\s|$)/);
  return end === -1 ? body : body.slice(0, end + 1);
}
