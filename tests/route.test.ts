import { describe, expect, test } from "bun:test";
import { parseRoute, projectHref, sectionHref } from "../src/route";

const exists = (id: string) => id === "bench" || id === "midnight-cli";

describe("parseRoute", () => {
  test("no hash is the top of the home page", () => {
    expect(parseRoute("", exists)).toEqual({ page: "home", section: undefined });
    expect(parseRoute("#", exists)).toEqual({ page: "home", section: undefined });
  });

  test("a section hash scrolls the home page", () => {
    expect(parseRoute("#agents", exists)).toEqual({ page: "home", section: "agents" });
    expect(parseRoute(sectionHref("contact"), exists)).toEqual({ page: "home", section: "contact" });
  });

  test("an unknown hash is the home page, unscrolled", () => {
    expect(parseRoute("#nope", exists)).toEqual({ page: "home", section: undefined });
  });

  test("a project address opens its case study, and round-trips", () => {
    expect(parseRoute(projectHref("midnight-cli"), exists)).toEqual({ page: "project", id: "midnight-cli" });
    expect(parseRoute("#/work/bench/", exists)).toEqual({ page: "project", id: "bench" });
  });

  test("a project that does not exist falls back to the work", () => {
    expect(parseRoute("#/work/nope", exists)).toEqual({ page: "home", section: "work" });
  });
});
