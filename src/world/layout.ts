// The city plan: where every tower, street and project landmark stands. Pure
// and seeded, so the same city is built on every visit and the plan is tested
// without a GPU.

export interface Tower {
  readonly x: number;
  readonly z: number;
  readonly w: number;
  readonly d: number;
  readonly h: number;
}

export interface Landmark extends Tower {
  readonly projectId: string;
  /** Angle around the plaza, radians. */
  readonly angle: number;
}

export interface CityPlan {
  readonly towers: readonly Tower[];
  readonly landmarks: readonly Landmark[];
  /** Street centre lines, one every `block` units in x and z. */
  readonly streets: readonly number[];
  readonly block: number;
  readonly plazaRadius: number;
  readonly extent: number;
}

export const BLOCK = 14;
export const STREET = 4;
export const PLAZA_RADIUS = 18;
export const LANDMARK_RING = 30;
export const EXTENT = 6; // blocks from the centre to the edge

/** Mulberry32: small, fast and good enough for placing buildings. */
export function rng(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function planCity(projectIds: readonly string[], seed = 349): CityPlan {
  const rand = rng(seed);
  const half = EXTENT * BLOCK;
  const streets: number[] = [];
  for (let s = -half; s <= half; s += BLOCK) streets.push(s);

  const landmarks: Landmark[] = projectIds.map((projectId, i) => {
    const angle = (i / projectIds.length) * Math.PI * 2 + Math.PI / 2;
    return {
      projectId,
      angle,
      x: Math.cos(angle) * LANDMARK_RING,
      z: Math.sin(angle) * LANDMARK_RING,
      w: 5,
      d: 5,
      h: 26 + (i % 3) * 7,
    };
  });

  const towers: Tower[] = [];
  const lot = (BLOCK - STREET) / 2; // two lots per block side
  for (let bx = -half; bx < half; bx += BLOCK) {
    for (let bz = -half; bz < half; bz += BLOCK) {
      for (let ix = 0; ix < 2; ix++) {
        for (let iz = 0; iz < 2; iz++) {
          const cx = bx + STREET / 2 + lot * ix + lot / 2;
          const cz = bz + STREET / 2 + lot * iz + lot / 2;
          const r = Math.hypot(cx, cz);
          if (r < PLAZA_RADIUS + lot) continue;
          if (landmarks.some((l) => Math.hypot(l.x - cx, l.z - cz) < l.w + lot)) continue;
          if (rand() < 0.12) continue; // the odd empty lot breaks up the grid
          // Taller towards a ring around the plaza, lower at the edges.
          const falloff = Math.max(0.15, 1 - Math.abs(r - 50) / 70);
          const h = 4 + rand() * 38 * falloff + (rand() < 0.06 ? 30 : 0);
          const w = lot * (0.55 + rand() * 0.4);
          const d = lot * (0.55 + rand() * 0.4);
          towers.push({ x: cx, z: cz, w, d, h });
        }
      }
    }
  }
  return { towers, landmarks, streets, block: BLOCK, plazaRadius: PLAZA_RADIUS, extent: half };
}

/** A closed loop along the streets around one block, for an agent to walk. */
export function streetLoop(plan: CityPlan, bx: number, bz: number): Array<[number, number]> {
  const x0 = plan.streets[bx]!;
  const z0 = plan.streets[bz]!;
  const x1 = x0 + plan.block;
  const z1 = z0 + plan.block;
  return [
    [x0, z0],
    [x1, z0],
    [x1, z1],
    [x0, z1],
  ];
}
