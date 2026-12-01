import { describe, expect, test } from "bun:test";
import { HELP, parse } from "../src/commands";
import { agents, episodes } from "../src/data/agents";
import { featured, person, projects, roles, skills } from "../src/data/profile";
import { afterEpisode, boot, caseStudyOf, contact, eggReply, episodeList, experience, help, projectDetail, projectList, skillList, timecode, type Block, type Piece } from "../src/terminal";

const pieces = (blocks: readonly Block[]): Piece[] => blocks.flatMap((b) => (b.kind === "line" ? [...b.pieces] : b.rows.flatMap(([k, v]) => [k, v])));
const runs = (blocks: readonly Block[]): string[] => pieces(blocks).flatMap((p) => (typeof p === "object" && "run" in p ? [p.run] : []));
const text = (blocks: readonly Block[]): string => pieces(blocks).map((p) => (typeof p === "string" ? p : p.text)).join(" ");

describe("what the terminal prints", () => {
  test("every clickable command in every output parses to a real command", () => {
    const all = [help(), projectList("all"), episodeList(), ...episodes.map((_, i) => [afterEpisode(i)]), ...(["sudo", "rm", "hire", "exit", "hello"] as const).map((e) => eggReply(e).blocks)];
    const commands = all.flatMap(runs);
    expect(commands.length).toBeGreaterThan(projects.length);
    for (const c of commands) expect(["error", "empty"]).not.toContain(parse(c).kind);
  });

  test("help lists every command", () => {
    expect(help()[1]).toMatchObject({ kind: "table" });
    const t = help()[1];
    if (t?.kind !== "table") throw new Error("no table");
    expect(t.rows).toHaveLength(HELP.length);
  });

  test("projects lists all of them, and the agents filter only agent work", () => {
    expect(runs(projectList("all"))).toHaveLength(projects.length);
    expect(runs(projectList("agents"))).toHaveLength(projects.filter((p) => p.kind === "agents").length);
  });

  test("experience has every role, newest first", () => {
    expect(text(experience())).toContain(roles[0]!.org);
    const t = experience()[0];
    expect(t?.kind === "table" && t.rows.length).toBe(roles.length);
  });

  test("contact links the email and every profile", () => {
    const links = pieces(contact()).flatMap((p) => (typeof p === "object" && "href" in p ? [p.href] : []));
    expect(links).toEqual([`mailto:${person.email}`, ...person.links.map((l) => l.url)]);
  });

  test("open goes to a case study for featured work, and prints the rest in full", () => {
    for (const p of featured()) expect(caseStudyOf(p)).toBe(`#/work/${p.id}`);
    const whistle = projects.find((p) => p.id === "whistle")!;
    expect(caseStudyOf(whistle)).toBeUndefined();
    expect(text(projectDetail(whistle))).toContain("Private repository");
  });

  test("after each conversation, the next one is offered, and after the last, help", () => {
    expect(runs([afterEpisode(0)])).toEqual(["agents 2", "help"]);
    expect(runs([afterEpisode(episodes.length - 1)])).toEqual(["help"]);
  });

  test("hire prints the contact details", () => {
    expect(eggReply("hire").blocks).toEqual(contact());
    expect(eggReply("exit").then).toBe("all");
  });

  test("timecodes are minutes and seconds since the channel opened", () => {
    expect(timecode(0)).toBe("00:00");
    expect(timecode(65_400)).toBe("01:05");
    expect(timecode(-5)).toBe("00:00");
  });

  test("skills print one row per group, with its items", () => {
    const t = skillList()[0];
    if (t?.kind !== "table") throw new Error("no table");
    expect(t.rows).toEqual(skills.map((s) => [s.group, s.items]));
  });
});

describe("the hero's boot lines", () => {
  test("whoami, then his role, the agents on the channel and where he is, from the data", () => {
    const b = boot();
    expect(b.command).toBe("whoami");
    expect(b.rows.map(([k]) => k)).toEqual(["role", "agents", "based"]);
    expect(b.rows[0]![1]).toBe("software engineer · DevX at the Midnight Foundation");
    expect(b.rows[2]![1]).toBe(person.location);
  });

  test("counts the agents that speak for a project, not the host", () => {
    const speakers = agents.filter((a) => a.id !== "norm").length;
    expect(boot().rows[1]![1]).toBe(`${speakers} on the channel`);
    expect(speakers).toBe(6);
  });
});
