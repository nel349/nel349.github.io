// Turns a line typed into the agents' terminal into a command. Pure, so every
// rule is unit tested and the terminal only has to render. A visitor who types a
// question instead of a command gets it asked.

import { agents, type AgentId } from "./data/agents";
import { projects } from "./data/profile";

export type Command =
  | { readonly kind: "help" }
  | { readonly kind: "whoami" }
  | { readonly kind: "projects"; readonly filter: "all" | "agents" | "zk" }
  | { readonly kind: "open"; readonly projectId: string }
  | { readonly kind: "experience" }
  | { readonly kind: "skills" }
  | { readonly kind: "contact" }
  | { readonly kind: "agents"; readonly episode: number | undefined }
  | { readonly kind: "ask"; readonly agent: AgentId | undefined; readonly question: string }
  | { readonly kind: "tour" }
  | { readonly kind: "fight"; readonly args: readonly string[] }
  | { readonly kind: "egg"; readonly egg: Egg }
  | { readonly kind: "clear" }
  | { readonly kind: "empty" }
  | { readonly kind: "error"; readonly message: string };

/** Commands nobody needs, answered anyway. */
export type Egg = "sudo" | "rm" | "hire" | "exit" | "hello";

const EGGS: Readonly<Record<string, Egg>> = { sudo: "sudo", rm: "rm", hire: "hire", exit: "exit", quit: "exit", hi: "hello", hello: "hello", hey: "hello" };

export interface CommandHelp {
  readonly usage: string;
  readonly about: string;
}

export const HELP: readonly CommandHelp[] = [
  { usage: "<question>", about: "ask anything about his work" },
  { usage: "@<agent> <question>", about: "ask one agent, e.g. @mandate how is the limit enforced?" },
  { usage: "agents [n]", about: "play one of the agents' conversations" },
  { usage: "fight [agent] [agent]", about: "two agents fight three rounds of hidden moves, as in AFL" },
  { usage: "projects [agents|zk]", about: "list the work" },
  { usage: "open <project>", about: "a project's details, or its case study" },
  { usage: "whoami", about: "who Norman is" },
  { usage: "experience", about: "roles, newest first" },
  { usage: "skills", about: "what he works with" },
  { usage: "contact", about: "email and links" },
  { usage: "tour", about: "step through the featured work in the 3D panel" },
  { usage: "clear", about: "clear the screen" },
];

const ALIASES: Readonly<Record<string, string>> = {
  "?": "help",
  ls: "projects",
  work: "projects",
  cat: "open",
  cd: "open",
  resume: "experience",
  jobs: "experience",
  stack: "skills",
  talk: "agents",
  chat: "agents",
  cls: "clear",
};

export const MAX_QUESTION = 500;

export function parse(line: string): Command {
  const trimmed = line.trim();
  if (trimmed === "") return { kind: "empty" };
  const [head = "", ...rest] = trimmed.split(/\s+/);
  const name = ALIASES[head.toLowerCase()] ?? head.toLowerCase();
  const args = rest.join(" ");

  switch (name) {
    case "help":
    case "whoami":
    case "experience":
    case "skills":
    case "contact":
    case "tour":
    case "clear":
      return { kind: name };
    case "projects": {
      const filter = args.toLowerCase();
      if (filter === "") return { kind: "projects", filter: "all" };
      if (filter === "agents" || filter === "zk") return { kind: "projects", filter };
      return { kind: "error", message: `projects takes "agents" or "zk", not "${args}"` };
    }
    case "open":
      return parseOpen(args);
    case "agents": {
      if (args === "") return { kind: "agents", episode: undefined };
      const n = Number(args);
      if (Number.isInteger(n) && n >= 1) return { kind: "agents", episode: n };
      return { kind: "error", message: `agents takes an episode number, not "${args}"` };
    }
    case "ask":
      return parseAsk(args);
    case "fight":
      return { kind: "fight", args: rest };
    default:
      if (EGGS[name]) return { kind: "egg", egg: EGGS[name] };
      // Anything else is a question, "@kuira what is it?" and "RAG" alike.
      return parseAsk(trimmed);
  }
}

function parseOpen(args: string): Command {
  const wanted = normalise(args);
  if (wanted === "") return { kind: "error", message: "open which project? type projects" };
  const match = projects.find((p) => normalise(p.id) === wanted || normalise(p.name).startsWith(wanted));
  if (!match) return { kind: "error", message: `no project named "${args}". type projects` };
  return { kind: "open", projectId: match.id };
}

function parseAsk(args: string): Command {
  let agent: AgentId | undefined;
  let question = args.trim();
  const mention = /^@(\S+)\s*/.exec(question);
  if (mention) {
    const found = agents.find((a) => a.id === mention[1]!.toLowerCase());
    if (!found) return { kind: "error", message: `no agent named @${mention[1]}. agents: ${agents.map((a) => a.id).join(", ")}` };
    agent = found.id;
    question = question.slice(mention[0].length).trim();
  }
  if (question === "") return { kind: "error", message: "ask what? e.g. ask what did he build for agents?" };
  if (question.length > MAX_QUESTION) return { kind: "error", message: `keep it under ${MAX_QUESTION} characters` };
  return { kind: "ask", agent, question };
}

function normalise(s: string): string {
  return s.toLowerCase().replace(/[^a-z0-9]/g, "");
}
