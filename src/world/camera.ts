// Where the camera wants to be, and how it gets there. Pure maths on plain
// vectors, so the flights are tested without a renderer.

export interface Vec3 {
  x: number;
  y: number;
  z: number;
}

export interface Shot {
  readonly eye: Vec3;
  readonly target: Vec3;
}

export type CameraMode =
  | { readonly kind: "orbit" }
  | { readonly kind: "tour" }
  | { readonly kind: "landmark"; readonly x: number; readonly z: number; readonly h: number; readonly angle: number }
  | { readonly kind: "plaza" };

/** The shot a mode asks for at time `t` seconds. */
export function shotFor(mode: CameraMode, t: number): Shot {
  switch (mode.kind) {
    case "orbit": {
      const a = t * 0.035;
      return { eye: { x: Math.cos(a) * 128, y: 52, z: Math.sin(a) * 128 }, target: { x: 0, y: 14, z: 0 } };
    }
    case "tour": {
      const a = t * 0.12;
      const r = 60 + Math.sin(t * 0.21) * 22;
      return {
        eye: { x: Math.cos(a) * r, y: 20 + Math.sin(t * 0.33) * 10, z: Math.sin(a) * r },
        target: { x: Math.cos(a + 0.6) * r * 0.4, y: 10, z: Math.sin(a + 0.6) * r * 0.4 },
      };
    }
    case "landmark": {
      // Stand across the open plaza, the only place guaranteed to be clear,
      // far enough back that the tower and its sign both fit in the frame.
      const across = mode.angle + Math.PI + 0.35;
      return {
        eye: { x: Math.cos(across) * 12, y: mode.h * 0.45, z: Math.sin(across) * 12 },
        target: { x: mode.x, y: mode.h * 0.85, z: mode.z },
      };
    }
    case "plaza": {
      const a = t * 0.05;
      return { eye: { x: Math.cos(a) * 26, y: 11, z: Math.sin(a) * 26 }, target: { x: 0, y: 2, z: 0 } };
    }
  }
}

/** Frame-rate independent easing towards a goal: `rate` is per second. */
export function damp(current: number, goal: number, rate: number, dt: number): number {
  return goal + (current - goal) * Math.exp(-rate * dt);
}

export function dampVec(current: Vec3, goal: Vec3, rate: number, dt: number): void {
  current.x = damp(current.x, goal.x, rate, dt);
  current.y = damp(current.y, goal.y, rate, dt);
  current.z = damp(current.z, goal.z, rate, dt);
}
