// The Workers AI path for /v1/ask, the default: an open model on
// Cloudflare's own network, inside the free daily allocation. No key and no
// SDK: the Worker's AI binding makes the call. The answer comes back whole
// (answers are two to five sentences) and the site types it out.

import type { AnswerFn, Env } from "./handler";
import { SYSTEM, userTurn } from "./prompt";

/** Answers are short; the cap also bounds what one question can cost. */
export const MAX_ANSWER_TOKENS = 320;

/**
 * The answer text from a Workers AI result. Models answer in one of two shapes:
 * `{ response }` (most text models, granite among them) or the chat
 * completions shape `{ choices: [{ message: { content } }] }` (gemma 4).
 */
export function answerText(result: unknown): string {
  if (typeof result !== "object" || result === null) return "";
  const r = result as { response?: unknown; choices?: unknown };
  if (typeof r.response === "string") return r.response.trim();
  if (Array.isArray(r.choices)) {
    const content = (r.choices[0] as { message?: { content?: unknown } } | undefined)?.message?.content;
    if (typeof content === "string") return content.trim();
  }
  return "";
}

/** The one model call, kept apart so the handler's tests can stand it in. */
export type RunModel = (env: Env, messages: ReadonlyArray<{ role: "system" | "user"; content: string }>) => Promise<unknown>;

/**
 * What the model is sent. Reasoning models (gemma 4) think before answering
 * unless told not to, and the thinking would spend the whole token cap before
 * any answer is written; models without a thinking mode ignore the setting.
 */
export function modelInput(messages: ReadonlyArray<{ role: "system" | "user"; content: string }>) {
  return { messages: [...messages], max_tokens: MAX_ANSWER_TOKENS, chat_template_kwargs: { enable_thinking: false } };
}

export const runOnWorkersAi: RunModel = (env, messages) =>
  // The binding's types key each model's input by its id; the id is a setting
  // here (AI_MODEL), so the call is typed as the default model's.
  env.AI.run(env.AI_MODEL as "@cf/ibm-granite/granite-4.0-h-micro", modelInput(messages) as AiTextGenerationInput);

export function workersAiAnswer(run: RunModel = runOnWorkersAi): AnswerFn {
  return async function* (input, env) {
    const text = answerText(await run(env, [
      { role: "system", content: SYSTEM },
      { role: "user", content: userTurn(input) },
    ]));
    if (text === "") throw new Error("Workers AI returned no answer text");
    yield text;
  };
}
