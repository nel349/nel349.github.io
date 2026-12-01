// What each terminal command prints, as plain data. The agents section renders
// it; keeping it pure means every command's output is tested without a page.

import { HELP, type Egg } from "./commands";
import { agents, episodes, type AgentId } from "./data/agents";
import { featured, person, projects, roles, shortName, skills, type Project } from "./data/profile";
import { projectHref } from "./route";

/** A run of text: plain, a link, or a command the visitor can click to run. */
export type Piece = string | { readonly text: string; readonly href: string; readonly external?: boolean } | { readonly text: string; readonly run: string };

export type Block =
  | { readonly kind: "line"; readonly tone?: "dim" | "err" | "head"; readonly pieces: readonly Piece[] }
  | { readonly kind: "table"; readonly rows: ReadonlyArray<readonly [Piece, Piece]> };

const line = (tone: "dim" | "err" | "head" | undefined, ...pieces: Piece[]): Block => (tone ? { kind: "line", tone, pieces } : { kind: "line", pieces });

/** The shortest name `open` accepts for a project: its id. */
const openCmd = (p: Project): string => `open ${p.id}`;

export function help(): Block[] {
  return [
    line("dim", "Type a question, or one of these. Click any of them to run it."),
    // A command is clickable when it runs without arguments it needs.
    { kind: "table", rows: HELP.map((h) => [h.usage.includes("<") ? h.usage : { text: h.usage, run: h.usage.split(" ")[0]! }, h.about]) },
  ];
}

export function whoami(): Block[] {
  return [line("head", person.name), line(undefined, person.headline), line(undefined, person.summary), line("dim", `Based in ${person.location}.`)];
}

/** The lines above his name in the hero: whoami, run once as the page opens. */
export function boot(): { readonly command: string; readonly rows: ReadonlyArray<readonly [string, string]> } {
  const [role = "", ...where] = person.headline.split(", ");
  return {
    command: "whoami",
    rows: [
      ["role", `${role.toLowerCase()} · ${where.join(", ")}`],
      ["agents", `${agents.filter((a) => a.id !== "norm").length} on the channel`],
      ["based", person.location],
    ],
  };
}

export function projectList(filter: "all" | "agents" | "zk"): Block[] {
  const shown = projects.filter((p) => filter === "all" || p.kind === filter || (filter === "zk" && p.kind === "mobile"));
  return [
    line("dim", `${shown.length} of ${projects.length} projects. Click one to open it.`),
    { kind: "table", rows: shown.map((p) => [{ text: shortName(p), run: openCmd(p) }, p.oneLiner]) },
  ];
}

export function experience(): Block[] {
  return [{ kind: "table", rows: roles.map((r) => [r.dates, `${r.title}, ${r.org}`]) }];
}

export function skillList(): Block[] {
  return [{ kind: "table", rows: skills.map((s) => [s.group, s.items]) }];
}

export function contact(): Block[] {
  return [
    line(undefined, { text: person.email, href: `mailto:${person.email}` }),
    line(undefined, ...person.links.flatMap((l, i): Piece[] => [...(i ? ["  ·  "] : []), { text: l.label, href: l.url, external: true }])),
  ];
}

/** A project without a case study, printed in full. */
export function projectDetail(p: Project): Block[] {
  const links = p.links.flatMap((l, i): Piece[] => [...(i ? ["  ·  "] : []), { text: l.label, href: l.url, external: true }]);
  return [
    line("head", p.name),
    line(undefined, p.oneLiner),
    ...p.body.map((t) => line(undefined, t)),
    line("dim", `${p.status} · ${p.stack}`),
    ...(links.length ? [line(undefined, ...links)] : [line("dim", "Private repository")]),
  ];
}

/** Where `open` goes: a featured project's case study, or nowhere (print it here). */
export function caseStudyOf(p: Project): string | undefined {
  return featured().some((f) => f.id === p.id) ? projectHref(p.id) : undefined;
}

export function episodeList(): Block[] {
  return [line("dim", "The agents' conversations:"), { kind: "table", rows: episodes.map((e, i) => [{ text: `agents ${i + 1}`, run: `agents ${i + 1}` }, e.title]) }];
}

/** The line shown when a conversation ends: what to do next. */
export function afterEpisode(index: number): Block {
  const next = index + 1 < episodes.length ? index + 2 : undefined;
  return next
    ? line("dim", "Next: ", { text: `agents ${next}`, run: `agents ${next}` }, ` · ${episodes[next - 1]!.title}. Or type a question, or `, { text: "help", run: "help" }, ".")
    : line("dim", "That was the last one. Type a question, or ", { text: "help", run: "help" }, ".");
}

/** mm:ss since the channel opened, for the margin of each line. */
export function timecode(ms: number): string {
  const s = Math.max(0, Math.floor(ms / 1000));
  return `${String(Math.floor(s / 60)).padStart(2, "0")}:${String(s % 60).padStart(2, "0")}`;
}

/** What the eggs answer: something one of the agents says, then any blocks. */
export interface EggReply {
  readonly say?: readonly [AgentId, string];
  readonly blocks: readonly Block[];
  /** Somewhere on the page to send the visitor afterwards. */
  readonly then?: "all";
}

export function eggReply(egg: Egg): EggReply {
  switch (egg) {
    case "sudo":
      return { say: ["mandate", "Permission denied. Agents here get only the access they were granted, and so do visitors."], blocks: [line("dim", "Try ", { text: "fight", run: "fight" }, " instead.")] };
    case "rm":
      return { say: ["pod", "This terminal is read-only. Nothing gets deleted without the owner's approval."], blocks: [] };
    case "hire":
      return { say: ["norm", "Good call. Here is how to reach him."], blocks: contact() };
    case "exit":
      return { say: ["norm", "There is no exit, only more page. Taking you to the rest of his work."], blocks: [], then: "all" };
    case "hello":
      return { say: ["norm", "Hi. Ask me anything about Norman's work, or type fight to watch two of us spar."], blocks: [] };
  }
}
