import { describe, expect, test } from "bun:test";
import { complete } from "../src/terminal";

describe("tab completion", () => {
  test("completes a unique command prefix", () => {
    expect(complete("wh")).toBe("whoami ");
    expect(complete("exp")).toBe("experience ");
  });

  test("leaves ambiguous or unknown prefixes alone", () => {
    expect(complete("a")).toBe("a"); // agents, ask
    expect(complete("zz")).toBe("zz");
  });

  test("completes project ids after open", () => {
    expect(complete("open ben")).toBe("open bench");
    expect(complete("open k")).toBe("open k"); // kuira, kicks
  });

  test("completes agent mentions after ask", () => {
    expect(complete("ask @ma")).toBe("ask @mandate ");
  });
});
