// What the command bar suggests as the visitor types. The bar runs the same
// commands as the agents' terminal, so it offers the same ones: whatever they
// typed first (as a question or a command), then the commands that match.

import { parse } from "./commands";
import { episodes, projectOf, type AgentId } from "./data/agents";
import { featured, findProject, projects, shortName } from "./data/profile";
import { FIGHTERS, pickFighters } from "./fight";
import { caseStudyOf } from "./terminal";

export interface Suggestion {
  /** What the row shows, and what it runs. */
  readonly run: string;
  readonly about: string;
}

export const MAX_SUGGESTIONS = 6;

/** Shown before anything is typed. */
const STARTERS: readonly Suggestion[] = [
  { run: "agents 1", about: "the agents explain their projects" },
  { run: "fight", about: "two agents, three rounds of hidden moves" },
  { run: "projects agents", about: "all the agent work" },
  { run: "open bench", about: "the Bench case study" },
  { run: "experience", about: "roles, newest first" },
  { run: "help", about: "every command" },
];

const CATALOG: readonly Suggestion[] = [
  ...STARTERS,
  { run: "projects", about: "everything he has built" },
  { run: "projects zk", about: "the zero-knowledge work" },
  ...episodes.map((e, i) => ({ run: `agents ${i + 1}`, about: e.title })),
  ...FIGHTERS.map((f) => ({ run: `fight ${f}`, about: `${f} against a random agent` })),
  ...projects.map((p) => ({ run: `open ${p.id}`, about: shortName(p) === p.id ? p.oneLiner : `${shortName(p)} · ${p.oneLiner}` })),
  { run: "whoami", about: "who Norman is" },
  { run: "skills", about: "what he works with" },
  { run: "contact", about: "email and links" },
  { run: "tour", about: "step through the featured work in the 3D panel" },
  ...featured().map((p) => ({ run: `draw ${p.id}`, about: `${shortName(p)} in the 3D panel` })),
];

const squash = (s: string): string => s.toLowerCase().replace(/[^a-z0-9@ ]/g, "").replace(/\s+/g, " ").trim();

/** Who a line is addressed to, for the mark beside the bar: @agent, else the host. */
export function addressee(text: string): AgentId {
  const cmd = parse(text);
  return cmd.kind === "ask" && cmd.agent ? cmd.agent : "norm";
}

export function suggestions(text: string): Suggestion[] {
  const typed = text.trim();
  if (typed === "") return STARTERS.slice(0, MAX_SUGGESTIONS);
  const out: Suggestion[] = [];
  const cmd = parse(typed);
  if (cmd.kind === "ask") {
    out.push({ run: typed, about: `ask ${cmd.agent ?? "norm"}, in the agents terminal` });
    // Then what else that agent can show: its project, and a fight.
    const pid = cmd.agent && projectOf(cmd.agent);
    for (const run of cmd.agent ? [`open ${pid}`, `fight ${cmd.agent}`] : []) {
      const c = CATALOG.find((c) => c.run === run);
      if (c) out.push(c);
    }
  }
  // Only what would run: a fight's fighters are checked when it starts, so check them here too.
  else if (cmd.kind !== "error" && cmd.kind !== "empty" && !(cmd.kind === "fight" && pickFighters(cmd.args).kind === "error")) out.push({ run: typed, about: "run it" });
  const q = squash(typed);
  // Commands that start with what was typed first, then ones that contain it anywhere.
  const starts = CATALOG.filter((c) => squash(c.run).startsWith(q));
  const contains = CATALOG.filter((c) => !starts.includes(c) && (squash(c.run).includes(q) || squash(c.about).includes(q)));
  for (const c of [...starts, ...contains]) {
    if (out.length >= MAX_SUGGESTIONS) break;
    if (!out.some((o) => o.run === c.run)) out.push(c);
  }
  return out;
}

/**
 * Where a row the visitor chose takes them. A featured project goes straight
 * to its case study; everything else runs in the agents terminal, which comes
 * into view, except the tour and draw, which show the 3D panel up top.
 */
export type Destination = { readonly kind: "go"; readonly href: string } | { readonly kind: "terminal"; readonly show: boolean };

export function destination(line: string): Destination {
  const cmd = parse(line);
  if (cmd.kind === "open") {
    const href = caseStudyOf(findProject(cmd.projectId)!);
    if (href) return { kind: "go", href };
  }
  return { kind: "terminal", show: cmd.kind !== "tour" && cmd.kind !== "draw" };
}
