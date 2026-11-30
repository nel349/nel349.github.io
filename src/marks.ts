// Each agent's mark in the terminal: a small drawing, in dots, of the same
// sculpture the hero panel draws for its project. The host and the city have no
// sculpture, so theirs are drawn here: the site's ring for norm, a skyline for
// the city. Pure maths, so every mark is tested without a canvas.

import { sculpture } from "./chamber/shapes";
import { projectOf, type AgentId } from "./data/agents";
import { rng } from "./rng";

/** How many dots a mark keeps. Enough to read at 40px, few enough to draw at once. */
export const MARK_DOTS = 900;

/** Dots as x, y, z interleaved, scaled to fit inside the unit sphere, y up. */
export type Mark = Float32Array;

/** Keep every nth point of a sculpture, scaled to fit inside the unit sphere. */
export function sample(points: Float32Array, count = MARK_DOTS): Mark {
  const n = points.length / 3;
  const step = Math.max(1, Math.floor(n / count));
  const out = new Float32Array(Math.min(count, Math.floor(n / step)) * 3);
  let extent = 0;
  for (let k = 0, i = 0; k < out.length; k += 3, i += step) {
    for (let c = 0; c < 3; c++) out[k + c] = points[i * 3 + c]!;
    extent = Math.max(extent, Math.hypot(out[k]!, out[k + 1]!, out[k + 2]!));
  }
  if (extent > 0) for (let k = 0; k < out.length; k++) out[k] = out[k]! / extent;
  return out;
}

/**
 * Where each dot lands on a flat mark turned by yaw (about y) and tipped by
 * pitch (about x): x, y in [-1, 1] and a depth in [0, 1], 1 nearest.
 */
export function project(mark: Mark, yaw: number, pitch = 0.22): Float32Array {
  const out = new Float32Array(mark.length);
  const [cy, sy, cp, sp] = [Math.cos(yaw), Math.sin(yaw), Math.cos(pitch), Math.sin(pitch)];
  for (let k = 0; k < mark.length; k += 3) {
    const x = mark[k]!;
    const y = mark[k + 1]!;
    const z = mark[k + 2]!;
    const z1 = -x * sy + z * cy;
    out[k] = x * cy + z * sy;
    out[k + 1] = y * cp - z1 * sp;
    out[k + 2] = (y * sp + z1 * cp + 1) / 2;
  }
  return out;
}

function ring(): Mark {
  const r = rng(7);
  const out = new Float32Array(MARK_DOTS * 3);
  for (let k = 0; k < MARK_DOTS; k++) {
    const centre = k < MARK_DOTS * 0.12;
    const a = r() * Math.PI * 2;
    const rad = centre ? r() * 0.12 : 0.78 + (r() - 0.5) * 0.05;
    out[k * 3] = Math.cos(a) * rad;
    out[k * 3 + 1] = Math.sin(a) * rad;
    out[k * 3 + 2] = 0;
  }
  return out;
}

function skyline(): Mark {
  // Outlines of five towers on a street line, the way the city looks from far off.
  const towers: ReadonlyArray<readonly [x: number, w: number, h: number]> = [
    [-0.82, 0.26, 0.9],
    [-0.46, 0.3, 1.5],
    [-0.06, 0.22, 1.85],
    [0.28, 0.32, 1.2],
    [0.68, 0.24, 0.7],
  ];
  const edges: Array<readonly [number, number, number, number]> = [[-1, -0.9, 1, -0.9]];
  for (const [x, w, h] of towers) {
    const top = -0.9 + h;
    edges.push([x, -0.9, x, top], [x, top, x + w, top], [x + w, top, x + w, -0.9]);
  }
  const lengths = edges.map(([a, b, c, d]) => Math.hypot(c - a, d - b));
  const total = lengths.reduce((s, l) => s + l, 0);
  const r = rng(11);
  const out = new Float32Array(MARK_DOTS * 3);
  for (let k = 0; k < MARK_DOTS; k++) {
    let pick = r() * total;
    let e = 0;
    while (pick > lengths[e]! && e < edges.length - 1) pick -= lengths[e++]!;
    const [a, b, c, d] = edges[e]!;
    const t = r();
    out[k * 3] = (a + (c - a) * t + (r() - 0.5) * 0.02) * 0.7;
    out[k * 3 + 1] = (b + (d - b) * t + (r() - 0.5) * 0.02) * 0.7;
    out[k * 3 + 2] = (r() - 0.5) * 0.04;
  }
  return out;
}

const cache = new Map<AgentId, Mark>();

export function markFor(agent: AgentId): Mark {
  const hit = cache.get(agent);
  if (hit) return hit;
  const mark = agent === "norm" ? ring() : agent === "city" ? skyline() : sample(sculpture(projectOf(agent)!));
  cache.set(agent, mark);
  return mark;
}
