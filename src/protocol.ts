// The wire format between the site and the Worker, shared by both sides.

import type { AgentId } from "./data/agents";

/** Paths on the Worker, relative to API_BASE. */
export const API_ROUTES = {
  ask: "/v1/ask",
} as const;

/** The reply when no passage matches the question: there is nothing to ground an answer in, so no model is asked. */
export const NO_MATCH = "Nothing on this page matches that. Try asking about a project, a job or how to reach him.";

/** The question before this one and the answer it got, so a follow-up ("is that it?") has context. */
export interface Exchange {
  readonly question: string;
  readonly answer: string;
}

/** The previous answer is cut to this length before it is sent. */
export const MAX_PREVIOUS_ANSWER = 1_200;

export interface AskRequest {
  readonly question: string;
  readonly agent?: AgentId;
  readonly previous?: Exchange;
}

/** One server-sent event from the Worker, sent as `data: <json>\n\n`. */
export type AskEvent =
  | { readonly type: "sources"; readonly ids: readonly string[] }
  | { readonly type: "text"; readonly text: string }
  | { readonly type: "done" }
  | { readonly type: "error"; readonly message: string };

export function encodeEvent(event: AskEvent): string {
  return `data: ${JSON.stringify(event)}\n\n`;
}

/**
 * Splits a growing SSE buffer into complete events. Returns the events and the
 * unfinished tail to carry into the next chunk. Malformed events are dropped
 * rather than trusted.
 */
export function decodeEvents(buffer: string): { events: AskEvent[]; rest: string } {
  const events: AskEvent[] = [];
  const blocks = buffer.split("\n\n");
  const rest = blocks.pop() ?? "";
  for (const block of blocks) {
    const data = block
      .split("\n")
      .filter((l) => l.startsWith("data:"))
      .map((l) => l.slice(5).trimStart())
      .join("\n");
    if (data === "") continue;
    const event = parseEvent(data);
    if (event) events.push(event);
  }
  return { events, rest };
}

function parseEvent(data: string): AskEvent | undefined {
  let value: unknown;
  try {
    value = JSON.parse(data);
  } catch {
    return undefined;
  }
  if (typeof value !== "object" || value === null) return undefined;
  const v = value as Record<string, unknown>;
  switch (v.type) {
    case "sources":
      return Array.isArray(v.ids) && v.ids.every((x) => typeof x === "string") ? { type: "sources", ids: v.ids as string[] } : undefined;
    case "text":
      return typeof v.text === "string" ? { type: "text", text: v.text } : undefined;
    case "done":
      return { type: "done" };
    case "error":
      return typeof v.message === "string" ? { type: "error", message: v.message } : undefined;
    default:
      return undefined;
  }
}
