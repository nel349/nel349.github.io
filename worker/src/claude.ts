// The Claude path for /v1/ask, used when PROVIDER is "claude". Answers stay
// grounded: the model sees only the retrieved passages (prompt.ts).

import Anthropic from "@anthropic-ai/sdk";
import type { AnswerFn } from "./handler";
import { SYSTEM, userTurn } from "./prompt";

// Short answers in a terminal; a cap here is a deliberate cost limit.
const MAX_TOKENS = 1_024;

export const claudeAnswer: AnswerFn = async function* (input, env, signal) {
  if (!env.ANTHROPIC_API_KEY) throw new Error("ANTHROPIC_API_KEY is not set");
  const client = new Anthropic({ apiKey: env.ANTHROPIC_API_KEY });
  const stream = client.beta.messages.stream(
    {
      model: env.CLAUDE_MODEL,
      max_tokens: MAX_TOKENS,
      output_config: { effort: "low" },
      betas: ["server-side-fallback-2026-07-01"],
      fallbacks: "default",
      system: SYSTEM,
      messages: [{ role: "user", content: userTurn(input) }],
    },
    { signal },
  );
  for await (const event of stream) {
    if (event.type === "content_block_delta" && event.delta.type === "text_delta") yield event.delta.text;
  }
  const final = await stream.finalMessage();
  if (final.stop_reason === "refusal") yield "That one I can't answer here.";
};
