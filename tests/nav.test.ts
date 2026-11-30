import { describe, expect, test } from "bun:test";
import { counter, initial, keyAction, reduce, swipeAction } from "../src/chamber/nav";

const s0 = initial(10);

describe("reduce", () => {
  test("next and prev wrap around", () => {
    expect(reduce(s0, { type: "prev" }).index).toBe(9);
    expect(reduce({ ...s0, index: 9 }, { type: "next" }).index).toBe(0);
  });

  test("moving keeps an open project story open, and closes other panels", () => {
    expect(reduce({ ...s0, panel: "project" }, { type: "next" }).panel).toBe("project");
    expect(reduce({ ...s0, panel: "about" }, { type: "next" }).panel).toBe("none");
  });

  test("go ignores indexes out of range", () => {
    expect(reduce(s0, { type: "go", index: 4 }).index).toBe(4);
    expect(reduce(s0, { type: "go", index: 10 })).toBe(s0);
    expect(reduce(s0, { type: "go", index: -1 })).toBe(s0);
    expect(reduce(s0, { type: "go", index: 1.5 })).toBe(s0);
  });

  test("open and close panels", () => {
    const open = reduce(s0, { type: "open", panel: "about" });
    expect(open.panel).toBe("about");
    expect(reduce(open, { type: "close" }).panel).toBe("none");
  });

  test("needs at least one project", () => {
    expect(() => initial(0)).toThrow();
  });
});

describe("keyAction", () => {
  test("arrows move, Enter opens the story, / opens ask", () => {
    expect(keyAction("ArrowRight", false, "none")).toEqual({ type: "next" });
    expect(keyAction("ArrowLeft", false, "none")).toEqual({ type: "prev" });
    expect(keyAction("Enter", false, "none")).toEqual({ type: "open", panel: "project" });
    expect(keyAction("/", false, "none")).toEqual({ type: "open", panel: "ask" });
  });

  test("typing never navigates, but Escape still closes", () => {
    expect(keyAction("ArrowRight", true, "ask")).toBeUndefined();
    expect(keyAction("/", true, "ask")).toBeUndefined();
    expect(keyAction("Escape", true, "ask")).toEqual({ type: "close" });
    expect(keyAction("Escape", false, "none")).toBeUndefined();
  });
});

describe("swipeAction", () => {
  test("a sideways swipe moves, a scroll or a tap doesn't", () => {
    expect(swipeAction(-80, 10)).toEqual({ type: "next" });
    expect(swipeAction(80, 10)).toEqual({ type: "prev" });
    expect(swipeAction(30, 0)).toBeUndefined();
    expect(swipeAction(-80, 90)).toBeUndefined();
  });
});

test("counter pads to two digits", () => {
  expect(counter({ ...s0, index: 2 })).toBe("03 / 10");
});
