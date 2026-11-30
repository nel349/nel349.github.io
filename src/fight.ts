// A toy version of the hidden moves AFL's fighters use, played in the terminal.
// Each round both agents choose an attack and a guard (high, mid or low),
// publish only a SHA-256 commitment, then reveal; the reveal is checked against
// the commitment before it counts. An attack lands unless it meets a guard at
// the same height.

import { agents, type AgentId } from "./data/agents";

export const HEIGHTS = ["high", "mid", "low"] as const;
export type Height = (typeof HEIGHTS)[number];

export interface Move {
  readonly attack: Height;
  readonly guard: Height;
  /** Random hex that keeps the commitment from being guessed. */
  readonly salt: string;
}

export const ROUNDS = 3;
/** A fight still tied after ROUNDS goes to sudden death, up to this many rounds. */
export const MAX_ROUNDS = 6;

/** Whether to play round `round` (1-based), given the score so far. */
export function anotherRound(round: number, a: number, b: number): boolean {
  return round <= ROUNDS || (a === b && round <= MAX_ROUNDS);
}

/** The agents who can fight: everyone but the host, who referees. */
export const FIGHTERS: readonly AgentId[] = agents.map((a) => a.id).filter((id) => id !== "norm");

export function encode(m: Move): string {
  return `${m.attack}:${m.guard}:${m.salt}`;
}

export async function commit(m: Move): Promise<string> {
  const digest = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(encode(m)));
  return [...new Uint8Array(digest)].map((b) => b.toString(16).padStart(2, "0")).join("");
}

/** A revealed move counts only if it hashes to what was committed. */
export async function verify(m: Move, commitment: string): Promise<boolean> {
  return (await commit(m)) === commitment;
}

/** Points each side scores in a round: 1 for an attack that gets through. */
export function score(a: Move, b: Move): readonly [number, number] {
  return [a.attack === b.guard ? 0 : 1, b.attack === a.guard ? 0 : 1];
}

export function randomMove(random: () => number = Math.random): Move {
  const pick = (): Height => HEIGHTS[Math.floor(random() * HEIGHTS.length)]!;
  const salt = Array.from({ length: 16 }, () => Math.floor(random() * 256).toString(16).padStart(2, "0")).join("");
  return { attack: pick(), guard: pick(), salt };
}

export type FightPick = { readonly kind: "ok"; readonly a: AgentId; readonly b: AgentId } | { readonly kind: "error"; readonly message: string };

/** Who fights: the two named (with or without @), or two picked at random. */
export function pickFighters(args: readonly string[], random: () => number = Math.random): FightPick {
  const named = args.map((s) => s.replace(/^@/, "").toLowerCase()).filter((s) => s !== "" && s !== "vs");
  for (const n of named) {
    if (n === "norm") return { kind: "error", message: "norm referees. pick two of: " + FIGHTERS.join(", ") };
    if (!FIGHTERS.includes(n as AgentId)) return { kind: "error", message: `no fighter named ${n}. pick two of: ${FIGHTERS.join(", ")}` };
  }
  if (named.length > 2) return { kind: "error", message: "a fight takes two agents" };
  if (named.length === 2 && named[0] === named[1]) return { kind: "error", message: "an agent can't fight itself" };
  const pool = FIGHTERS.filter((f) => !named.includes(f));
  const draw = (): AgentId => pool.splice(Math.floor(random() * pool.length), 1)[0]!;
  const a = (named[0] as AgentId | undefined) ?? draw();
  const b = (named[1] as AgentId | undefined) ?? draw();
  return { kind: "ok", a, b };
}
