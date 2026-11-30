// The sculpture for each featured project, drawn in lines of light: points
// sampled along the edges and curves of a simple object, never filling its
// volume, so the shape reads as a drawing in the air. Plain maths, seeded,
// so every visit sees the same sculpture and every shape is tested without a
// GPU.
//
// Every shape has exactly POINTS points and fits inside the same box centred
// on the origin, so the GPU can morph point i of one shape into point i of
// the next.

import { rng } from "../rng";

export const POINTS = 49_152;
export const HALF_EXTENT = 3.6;
/** Share of points that hang loosely around the lines, giving them a glow. */
export const HALO = 0.18;

type Vec = readonly [number, number, number];
type Rand = () => number;

/** A curve that can place a point at t in [0, 1], and knows its length. */
interface Curve {
  readonly length: number;
  at(t: number): Vec;
}

// ── curves ──────────────────────────────────────────────────────────────────

const lerp = (a: Vec, b: Vec, t: number): Vec => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t];
const dist = (a: Vec, b: Vec): number => Math.hypot(b[0] - a[0], b[1] - a[1], b[2] - a[2]);

function seg(a: Vec, b: Vec): Curve {
  return { length: dist(a, b), at: (t) => lerp(a, b, t) };
}

function polyline(points: readonly Vec[], closed = false): Curve[] {
  const out: Curve[] = [];
  for (let i = 0; i < points.length - 1; i++) out.push(seg(points[i]!, points[i + 1]!));
  if (closed) out.push(seg(points[points.length - 1]!, points[0]!));
  return out;
}

/** An arc of a circle. `plane` picks the two axes it lies in; the third is fixed at `c`. */
function arc(c: Vec, radius: number, plane: "xy" | "xz" | "yz", from = 0, to = Math.PI * 2): Curve {
  return {
    length: Math.abs(to - from) * radius,
    at(t) {
      const a = from + (to - from) * t;
      const u = Math.cos(a) * radius;
      const v = Math.sin(a) * radius;
      if (plane === "xy") return [c[0] + u, c[1] + v, c[2]];
      if (plane === "xz") return [c[0] + u, c[1], c[2] + v];
      return [c[0], c[1] + u, c[2] + v];
    },
  };
}

/** The twelve edges of a box. */
function box(cx: number, cy: number, cz: number, w: number, h: number, d: number): Curve[] {
  const x = [cx - w / 2, cx + w / 2];
  const y = [cy - h / 2, cy + h / 2];
  const z = [cz - d / 2, cz + d / 2];
  const v = (i: number, j: number, k: number): Vec => [x[i]!, y[j]!, z[k]!];
  const out: Curve[] = [];
  for (const j of [0, 1]) for (const k of [0, 1]) out.push(seg(v(0, j, k), v(1, j, k)));
  for (const i of [0, 1]) for (const k of [0, 1]) out.push(seg(v(i, 0, k), v(i, 1, k)));
  for (const i of [0, 1]) for (const j of [0, 1]) out.push(seg(v(i, j, 0), v(i, j, 1)));
  return out;
}

/** A rectangle with rounded corners, upright in the XY plane at depth z. */
function roundRect(cx: number, cy: number, z: number, w: number, h: number, r: number): Curve[] {
  const l = cx - w / 2;
  const rt = cx + w / 2;
  const b = cy - h / 2;
  const t = cy + h / 2;
  return [
    seg([l + r, t, z], [rt - r, t, z]),
    seg([rt, t - r, z], [rt, b + r, z]),
    seg([rt - r, b, z], [l + r, b, z]),
    seg([l, b + r, z], [l, t - r, z]),
    arc([rt - r, t - r, z], r, "xy", 0, Math.PI / 2),
    arc([l + r, t - r, z], r, "xy", Math.PI / 2, Math.PI),
    arc([l + r, b + r, z], r, "xy", Math.PI, Math.PI * 1.5),
    arc([rt - r, b + r, z], r, "xy", Math.PI * 1.5, Math.PI * 2),
  ];
}

/** The edges of a regular polyhedron given by its vertices: every pair at the shortest distance. */
function polyhedron(c: Vec, size: number, verts: readonly Vec[]): Curve[] {
  const p = verts.map((v): Vec => [c[0] + v[0] * size, c[1] + v[1] * size, c[2] + v[2] * size]);
  let shortest = Infinity;
  for (let i = 0; i < p.length; i++) for (let j = i + 1; j < p.length; j++) shortest = Math.min(shortest, dist(p[i]!, p[j]!));
  const out: Curve[] = [];
  for (let i = 0; i < p.length; i++) for (let j = i + 1; j < p.length; j++) if (dist(p[i]!, p[j]!) < shortest * 1.01) out.push(seg(p[i]!, p[j]!));
  return out;
}

const PHI = (1 + Math.sqrt(5)) / 2;
const ICOSAHEDRON: Vec[] = [
  [-1, PHI, 0], [1, PHI, 0], [-1, -PHI, 0], [1, -PHI, 0],
  [0, -1, PHI], [0, 1, PHI], [0, -1, -PHI], [0, 1, -PHI],
  [PHI, 0, -1], [PHI, 0, 1], [-PHI, 0, -1], [-PHI, 0, 1],
];
const OCTAHEDRON: Vec[] = [[1, 0, 0], [-1, 0, 0], [0, 1, 0], [0, -1, 0], [0, 0, 1], [0, 0, -1]];

// ── sculptures ──────────────────────────────────────────────────────────────

/** Bench: a podium of three steps, and the record held above it. */
const podium = (): Curve[] => [
  ...box(0, -1.4, 0, 1.8, 2.4, 1.8),
  ...box(-1.9, -1.9, 0, 1.8, 1.4, 1.8),
  ...box(1.9, -2.2, 0, 1.8, 0.8, 1.8),
  arc([0, 1.0, 0], 0.75, "xy"),
  arc([0, 1.0, 0], 0.5, "xy"),
  ...polyline([[-0.45, -0.1, 0], [-0.25, 0.3, 0]]),
  ...polyline([[0.45, -0.1, 0], [0.25, 0.3, 0]]),
];

/** Turns curves about the vertical axis, to pose a shape for the camera. */
function turn(curves: readonly Curve[], angle: number): Curve[] {
  const c = Math.cos(angle);
  const s = Math.sin(angle);
  return curves.map((k) => ({
    length: k.length,
    at(t) {
      const [x, y, z] = k.at(t);
      return [x * c + z * s, y, -x * s + z * c];
    },
  }));
}

/** Tips curves towards the camera about the horizontal axis, to show a ring from above. */
function tip(curves: readonly Curve[], angle: number): Curve[] {
  const c = Math.cos(angle);
  const s = Math.sin(angle);
  return curves.map((k) => ({
    length: k.length,
    at(t) {
      const [x, y, z] = k.at(t);
      return [x, y * c - z * s, y * s + z * c];
    },
  }));
}

/** AFL: an original robot fighter, mid-jab, turned so the jab reads in profile. */
const fighter = (): Curve[] => turn(fighterFacing(), Math.PI * 0.42);

const fighterFacing = (): Curve[] => [
  ...box(0, 0.6, 0, 1.5, 1.9, 0.9), // torso
  ...box(0, -0.6, 0, 1.1, 0.45, 0.7), // waist
  ...box(0.05, 2.0, 0.05, 0.85, 0.75, 0.8), // head
  seg([-0.25, 2.05, 0.46], [0.35, 2.05, 0.46]), // visor
  ...box(-0.95, 1.35, 0, 0.55, 0.45, 0.75), // shoulders
  ...box(0.95, 1.35, 0, 0.55, 0.45, 0.75),
  ...polyline([[0.95, 1.25, 0.2], [1.2, 1.4, 1.6], [1.3, 1.5, 2.8]]), // jab
  ...box(1.3, 1.5, 3.05, 0.45, 0.45, 0.45),
  ...polyline([[-0.95, 1.25, 0], [-1.3, 0.5, 0.6], [-0.7, 1.4, 0.9]]), // guard
  ...box(-0.7, 1.55, 0.95, 0.4, 0.4, 0.4),
  ...polyline([[-0.4, -0.85, 0], [-0.9, -2.2, -0.9], [-1.0, -3.4, -1.3]]), // legs
  ...polyline([[0.4, -0.85, 0], [0.7, -2.2, 0.8], [0.6, -3.4, 0.5]]),
  arc([0, -3.45, 0], 1.6, "xz", 0, Math.PI * 1.2), // part of the ring floor
];

/** Mandate: a padlock inside the gauge of an allowance, part spent. */
const lock = (): Curve[] => [
  ...roundRect(0, -0.9, 0.55, 2.8, 2.3, 0.3),
  ...roundRect(0, -0.9, -0.55, 2.8, 2.3, 0.3),
  seg([-1.4, -0.9, 0.55], [-1.4, -0.9, -0.55]),
  seg([1.4, -0.9, 0.55], [1.4, -0.9, -0.55]),
  arc([0, 0.75, 0], 0.95, "xy", 0, Math.PI),
  seg([-0.95, 0.75, 0], [-0.95, 0.25, 0]),
  seg([0.95, 0.75, 0], [0.95, 0.25, 0]),
  arc([0, -0.65, 0.56], 0.22, "xy"),
  seg([0, -0.87, 0.56], [0, -1.35, 0.56]),
  arc([0, -0.3, 0], 3.0, "xy", Math.PI * 0.62, Math.PI * 2.38), // the allowance
  arc([0, -0.3, 0], 3.25, "xy", Math.PI * 0.62, Math.PI * 1.35), // what is left
];

/** Kuira: a phone, and on its screen a proof made on the device. */
const phone = (): Curve[] => [
  ...roundRect(0, 0, 0.18, 3.1, 6.2, 0.45),
  ...roundRect(0, 0, -0.18, 3.1, 6.2, 0.45),
  seg([-1.55, 0, 0.18], [-1.55, 0, -0.18]),
  seg([1.55, 0, 0.18], [1.55, 0, -0.18]),
  ...roundRect(0, 0.05, 0.19, 2.6, 5.3, 0.2),
  arc([0, 0.6, 0.2], 0.85, "xy"),
  ...polyline([[-0.4, 0.6, 0.2], [-0.1, 0.25, 0.2], [0.45, 0.95, 0.2]]),
  seg([-0.8, -1.0, 0.2], [0.8, -1.0, 0.2]),
  seg([-0.6, -1.4, 0.2], [0.6, -1.4, 0.2]),
];

/** Midnight CLI: a terminal window with a prompt waiting. */
function terminal(): Curve[] {
  const r = rng(7);
  const out: Curve[] = [...roundRect(0, 0, 0, 6.4, 4.4, 0.25), seg([-3.2, 1.6, 0], [3.2, 1.6, 0])];
  for (let i = 0; i < 3; i++) out.push(arc([-2.85 + i * 0.35, 1.9, 0], 0.09, "xy"));
  out.push(...polyline([[-2.8, 1.15, 0], [-2.55, 0.95, 0], [-2.8, 0.75, 0]]));
  out.push(seg([-2.35, 0.95, 0], [0.4, 0.95, 0]));
  for (let i = 0; i < 4; i++) out.push(seg([-2.8, 0.35 - i * 0.45, 0], [-2.8 + 1.2 + r() * 3.6, 0.35 - i * 0.45, 0]));
  out.push(...polyline([[-2.8, -1.65, 0], [-2.55, -1.85, 0], [-2.8, -2.05, 0]]));
  out.push(seg([-2.35, -2.05, 0], [-1.95, -2.05, 0])); // the cursor
  // Depth: the window is a pane of glass with a thickness.
  out.push(...roundRect(0, 0, -0.3, 6.4, 4.4, 0.25));
  return out;
}

/** POD: one idea at the centre, and the pod of agents around it, each linked in. */
const pods = (): Curve[] => tip(podsFlat(), 0.62);

function podsFlat(): Curve[] {
  const out: Curve[] = [...polyhedron([0, 0, 0], 0.62, ICOSAHEDRON)];
  for (let i = 0; i < 5; i++) {
    const a = (i / 5) * Math.PI * 2;
    const p: Vec = [Math.cos(a) * 2.9, Math.sin(a * 2) * 0.7, Math.sin(a) * 2.9];
    out.push(...polyhedron(p, 0.5, OCTAHEDRON), seg([p[0] * 0.38, p[1] * 0.38, p[2] * 0.38], [p[0] * 0.83, p[1] * 0.83, p[2] * 0.83]));
  }
  out.push(arc([0, 0, 0], 2.9, "xz"));
  return out;
}

/** Armet OS: intent falls through a funnel of filters; only what passes reaches the gate. */
function funnel(): Curve[] {
  const out: Curve[] = [];
  for (let i = 0; i < 6; i++) out.push(arc([0, 2.8 - i * 0.95, 0], 3.0 - i * 0.48, "xz"));
  for (let k = 0; k < 8; k++) {
    const a = (k / 8) * Math.PI * 2;
    out.push(seg([Math.cos(a) * 3.0, 2.8, Math.sin(a) * 3.0], [Math.cos(a) * 0.6, -1.95, Math.sin(a) * 0.6]));
  }
  out.push(...box(0, -2.9, 0, 1.4, 0.9, 1.4));
  return out;
}

const SCULPTURES: Readonly<Record<string, () => Curve[]>> = {
  bench: podium,
  afl: fighter,
  mandate: lock,
  kuira: phone,
  "midnight-cli": terminal,
  pod: pods,
  armet: funnel,
};

export const sculptureIds = (): string[] => Object.keys(SCULPTURES);

/**
 * POINTS points (x, y, z interleaved) along a sculpture's lines in proportion
 * to their length, most of them tight on the line and HALO of them hanging
 * loosely around it, shuffled so a morph swirls instead of sliding.
 */
export function sculpture(projectId: string, seed = 349): Float32Array {
  const build = SCULPTURES[projectId];
  if (!build) throw new Error(`no sculpture for ${projectId}`);
  const curves = build();
  const r = rng(seed);
  const total = curves.reduce((n, c) => n + c.length, 0);
  // A running sum lets each point find its curve by binary search.
  const ends: number[] = [];
  let run = 0;
  for (const c of curves) ends.push((run += c.length));
  const out = new Float32Array(POINTS * 3);
  for (let i = 0; i < POINTS; i++) {
    const pick = r() * total;
    let lo = 0;
    let hi = ends.length - 1;
    while (lo < hi) {
      const mid = (lo + hi) >> 1;
      if (ends[mid]! < pick) lo = mid + 1;
      else hi = mid;
    }
    const [x, y, z] = curves[lo]!.at(r());
    const spread = r() < HALO ? 0.16 : 0.012;
    out[i * 3] = x + gauss(r) * spread;
    out[i * 3 + 1] = y + gauss(r) * spread;
    out[i * 3 + 2] = z + gauss(r) * spread;
  }
  return fit(out);
}

function gauss(r: Rand): number {
  return Math.sqrt(-2 * Math.log(1 - r())) * Math.cos(2 * Math.PI * r());
}

/** Centres the cloud and scales it to fill the shared box. */
export function fit(points: Float32Array): Float32Array {
  const min = [Infinity, Infinity, Infinity];
  const max = [-Infinity, -Infinity, -Infinity];
  for (let i = 0; i < points.length; i += 3) {
    for (let k = 0; k < 3; k++) {
      min[k] = Math.min(min[k]!, points[i + k]!);
      max[k] = Math.max(max[k]!, points[i + k]!);
    }
  }
  const centre = [0, 1, 2].map((k) => (min[k]! + max[k]!) / 2);
  const span = Math.max(...[0, 1, 2].map((k) => max[k]! - min[k]!));
  const scale = (HALF_EXTENT * 2) / span;
  for (let i = 0; i < points.length; i += 3) {
    for (let k = 0; k < 3; k++) points[i + k] = (points[i + k]! - centre[k]!) * scale;
  }
  return points;
}
