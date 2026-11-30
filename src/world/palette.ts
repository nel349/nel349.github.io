// Colours of the night city, from Midnight City's own palette, and the colour
// each agent wears. CSS reads the same values from styles.css.

import type { AgentId } from "../data/agents";

export const CITY = {
  night: 0x030a17,
  surface: 0x0a1322,
  tile: 0x1f242d,
  signal: 0xff6a33,
  primary: 0xff4503,
  window: 0xf9d27a,
  mint: 0x76d6b0,
  sunsetLow: 0xe88a3c,
  sunsetMid: 0x6b4e7b,
  sunsetHigh: 0x1b1f3b,
} as const;

export const AGENT_COLOR: Readonly<Record<AgentId, number>> = {
  norm: 0xff4503,
  kuira: 0x76d6b0,
  mandate: 0xf9b43f,
  bench: 0x2ee65a,
  pod: 0xff9f7d,
  afl: 0xddde12,
  city: 0x18daf0,
};

/** Landmark colour: agent projects glow warm, zero-knowledge ones cool. */
export const PROJECT_COLOR = { agents: 0xff6a33, zk: 0x76d6b0 } as const;
