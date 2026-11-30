/** Frame-rate independent easing towards a goal: `rate` is per second. */
export function damp(current: number, goal: number, rate: number, dt: number): number {
  return goal + (current - goal) * Math.exp(-rate * dt);
}
