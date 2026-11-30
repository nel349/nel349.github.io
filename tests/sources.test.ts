import { describe, expect, test } from "bun:test";
import { corpus } from "../src/data/profile";
import { sourceLink, sourceLinks } from "../src/sources";

describe("cited sources", () => {
  test("every passage the search can cite leads somewhere", () => {
    for (const d of corpus()) expect(sourceLink(d.id)).toBeDefined();
  });

  test("a featured project opens its case study; others open the index", () => {
    expect(sourceLink("project:bench")).toEqual({ label: "Bench", href: "#/work/bench" });
    expect(sourceLink("project:whistle")).toEqual({ label: "Whistle", href: "#all" });
  });

  test("an unknown id leads nowhere rather than to a broken page", () => {
    expect(sourceLink("project:nope")).toBeUndefined();
    expect(sourceLink("mystery")).toBeUndefined();
  });

  test("repeated destinations collapse to one", () => {
    expect(sourceLinks(["role:nike", "role:ebay-test", "project:afl"])).toEqual([
      { label: "Experience", href: "#experience" },
      { label: "AFL", href: "#/work/afl" },
    ]);
  });
});
