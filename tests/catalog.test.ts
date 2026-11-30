import { describe, expect, test } from "bun:test";
import { applyFilter, filterOptions } from "../src/catalog";
import { FEATURED, featured, projects } from "../src/data/profile";

describe("the all-work index", () => {
  test("each filter's count is the number of projects it shows", () => {
    for (const o of filterOptions(projects)) expect(applyFilter(projects, o.filter).length).toBe(o.count);
  });

  test("the kinds together cover every project once", () => {
    const [all, ...kinds] = filterOptions(projects);
    expect(all!.count).toBe(projects.length);
    expect(kinds.reduce((n, o) => n + o.count, 0)).toBe(projects.length);
  });

  test("includes the projects visitors asked after", () => {
    const ids = projects.map((p) => p.id);
    for (const id of ["whistle", "midnight-city", "midnight-agents", "kicks", "toll"]) expect(ids).toContain(id);
  });
});

describe("the data", () => {
  test("ids are unique", () => {
    expect(new Set(projects.map((p) => p.id)).size).toBe(projects.length);
  });

  test("every featured id is a project with a feature, in order", () => {
    expect(featured().map((p) => p.id)).toEqual([...FEATURED]);
  });

  test("every screenshot is shipped with the site and described", async () => {
    for (const p of featured()) {
      for (const s of p.feature!.shots) {
        const file = Bun.file(`public/${s.src}`);
        expect(await file.exists()).toBe(true);
        expect(s.alt.length).toBeGreaterThan(10);
      }
    }
  });

  test("links are public https addresses", () => {
    for (const p of projects) for (const l of p.links) expect(l.url).toMatch(/^https:\/\//);
  });

  test("private repositories carry no code link", () => {
    for (const id of ["whistle", "afl", "armet", "midnight-city"]) {
      const p = projects.find((x) => x.id === id)!;
      expect(p.links.some((l) => l.label === "Code")).toBe(false);
    }
  });
});
