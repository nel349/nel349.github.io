// Where the visitor is: which project is on the pedestal, and which panel, if
// any, is open. Pure, so every key and gesture is tested.

export type Panel = "none" | "project" | "about" | "ask";

export interface NavState {
  readonly index: number;
  readonly count: number;
  readonly panel: Panel;
}

export type NavAction =
  | { readonly type: "next" }
  | { readonly type: "prev" }
  | { readonly type: "go"; readonly index: number }
  | { readonly type: "open"; readonly panel: Exclude<Panel, "none"> }
  | { readonly type: "close" };

export function initial(count: number): NavState {
  if (count < 1) throw new Error("need at least one project");
  return { index: 0, count, panel: "none" };
}

export function reduce(state: NavState, action: NavAction): NavState {
  switch (action.type) {
    case "next":
      return { ...state, index: (state.index + 1) % state.count, panel: state.panel === "project" ? "project" : "none" };
    case "prev":
      return { ...state, index: (state.index - 1 + state.count) % state.count, panel: state.panel === "project" ? "project" : "none" };
    case "go":
      if (!Number.isInteger(action.index) || action.index < 0 || action.index >= state.count) return state;
      return { ...state, index: action.index };
    case "open":
      return { ...state, panel: action.panel };
    case "close":
      return { ...state, panel: "none" };
  }
}

/** Keyboard shortcuts. Typing in a field never navigates. */
export function keyAction(key: string, typing: boolean, panel: Panel): NavAction | undefined {
  if (key === "Escape") return panel === "none" ? undefined : { type: "close" };
  if (typing) return undefined;
  switch (key) {
    case "ArrowRight":
    case "ArrowDown":
      return { type: "next" };
    case "ArrowLeft":
    case "ArrowUp":
      return { type: "prev" };
    case "Enter":
      return panel === "none" ? { type: "open", panel: "project" } : undefined;
    case "/":
      return { type: "open", panel: "ask" };
    default:
      return undefined;
  }
}

/** A horizontal swipe of at least 50 px that is mostly sideways. */
export function swipeAction(dx: number, dy: number): NavAction | undefined {
  if (Math.abs(dx) < 50 || Math.abs(dx) < Math.abs(dy) * 1.5) return undefined;
  return dx < 0 ? { type: "next" } : { type: "prev" };
}

/** "03 / 10" */
export function counter(state: NavState): string {
  const pad = (n: number) => String(n).padStart(2, "0");
  return `${pad(state.index + 1)} / ${pad(state.count)}`;
}
