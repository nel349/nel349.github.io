// The terminal: one input line, a scrolling log, command history and tab
// completion. It renders; commands.ts decides what a line means.

import { ask, liveAnswers } from "./ask";
import { HELP, parse, type Command } from "./commands";
import { agents, episodes, findAgent, type AgentId } from "./data/agents";
import { education, person, projects, roles, skills, type Project } from "./data/profile";
import { el, link, prefersReducedMotion, sleep } from "./dom";
import type { World } from "./world/types";

const COMPLETIONS = ["help", "whoami", "projects", "open", "experience", "skills", "agents", "ask", "tour", "contact", "clear"];

export class Terminal {
  private readonly history: string[] = [];
  private cursor = 0;
  private running: AbortController | undefined;
  private world: World | undefined;

  constructor(
    private readonly log: HTMLElement,
    private readonly input: HTMLInputElement,
    private readonly onSpeaker: (id: AgentId | undefined) => void,
  ) {
    input.addEventListener("keydown", (e) => this.onKey(e));
  }

  attachWorld(world: World): void {
    this.world = world;
  }

  /** Runs a line as if typed, echoing it first. */
  async run(line: string): Promise<void> {
    this.running?.abort();
    const controller = new AbortController();
    this.running = controller;
    if (line.trim()) {
      this.history.push(line);
      this.cursor = this.history.length;
    }
    this.echo(line);
    try {
      await this.execute(parse(line), controller.signal);
    } catch (err) {
      if (!controller.signal.aborted) this.print(`error: ${err instanceof Error ? err.message : String(err)}`, "err");
    } finally {
      if (this.running === controller) this.running = undefined;
      this.onSpeaker(undefined);
    }
  }

  print(text: string, tone = ""): HTMLElement {
    const line = el("div", `line ${tone}`.trim(), text);
    this.append(line);
    return line;
  }

  private append(node: HTMLElement): void {
    this.log.append(node);
    this.log.scrollTop = this.log.scrollHeight;
  }

  private echo(line: string): void {
    const row = el("div", "line echo");
    row.append(el("span", "prompt", `${person.handle}@midnight:~$ `), el("span", "", line));
    this.append(row);
  }

  private async execute(cmd: Command, signal: AbortSignal): Promise<void> {
    switch (cmd.kind) {
      case "empty":
        return;
      case "error":
        this.print(cmd.message, "err");
        return;
      case "clear":
        this.log.replaceChildren();
        return;
      case "help":
        this.help();
        return;
      case "whoami":
        this.whoami();
        return;
      case "projects":
        this.listProjects(cmd.filter);
        return;
      case "open":
        this.open(cmd.projectId);
        return;
      case "experience":
        this.experience();
        return;
      case "skills":
        this.section("skills");
        for (const s of skills) this.pair(s.group, s.items);
        return;
      case "contact":
        this.contact();
        return;
      case "tour":
        this.print("flying over the city. open a project to land.", "dim");
        this.world?.tour();
        return;
      case "agents":
        await this.playEpisode(cmd.episode, signal);
        return;
      case "ask":
        await this.answer(cmd.question, cmd.agent, signal);
        return;
    }
  }

  private section(title: string): void {
    this.append(el("div", "line section", `── ${title} `));
  }

  private pair(key: string, value: string): void {
    const row = el("div", "line pair");
    row.append(el("span", "key", key), el("span", "", value));
    this.append(row);
  }

  private help(): void {
    this.section("commands");
    for (const h of HELP) this.pair(h.usage, h.about);
    this.print("tab completes · ↑ ↓ walk history · esc stops a running command", "dim");
  }

  private whoami(): void {
    this.append(el("div", "line title", person.name));
    this.print(person.headline, "accent");
    this.print(person.tagline);
    this.print(person.summary, "dim");
    this.print("try: projects · agents · ask what has he built for agents?", "hint");
  }

  private listProjects(filter: "all" | "agents" | "zk"): void {
    const shown = projects.filter((p) => filter === "all" || p.kind === filter);
    this.section(filter === "all" ? "projects" : `projects · ${filter}`);
    for (const p of shown) {
      const row = el("button", "line project-row", "", { type: "button" });
      row.append(el("span", "key", p.id), el("span", "", p.oneLiner), el("span", `tag ${p.kind}`, p.kind));
      row.addEventListener("click", () => void this.run(`open ${p.id}`));
      this.append(row);
    }
    this.print("open <project> for the story", "hint");
  }

  private open(projectId: string): void {
    const p = projects.find((x) => x.id === projectId) as Project;
    this.world?.focusProject(p.id);
    this.append(el("div", "line title", p.name));
    this.print(p.oneLiner, "accent");
    this.pair("status", p.status);
    this.pair("stack", p.stack);
    for (const para of p.body) this.print(para);
    if (p.links.length) {
      const row = el("div", "line links");
      for (const l of p.links) row.append(link(`[${l.label}]`, l.url));
      this.append(row);
    }
  }

  private experience(): void {
    this.section("experience");
    for (const r of roles) {
      const head = el("div", "line role");
      head.append(el("span", "accent", r.title), el("span", "dim", ` · ${r.org} · ${r.dates}`));
      this.append(head);
      for (const pt of r.points) this.print(`  ${pt}`);
    }
    this.pair("education", education);
  }

  private contact(): void {
    this.section("contact");
    const mail = el("div", "line pair");
    mail.append(el("span", "key", "email"), link(person.email, `mailto:${person.email}`));
    this.append(mail);
    for (const l of person.links) {
      const row = el("div", "line pair");
      row.append(el("span", "key", l.label.toLowerCase()), link(l.url.replace(/^https:\/\//, ""), l.url));
      this.append(row);
    }
    this.pair("based in", person.location);
  }

  private async playEpisode(n: number | undefined, signal: AbortSignal): Promise<void> {
    const i = n === undefined ? 0 : n - 1;
    const episode = episodes[i];
    if (!episode) {
      this.print(`there are ${episodes.length} episodes: agents 1 to agents ${episodes.length}`, "err");
      return;
    }
    this.world?.gather();
    this.section(`#agents · ${episode.title}`);
    const fast = prefersReducedMotion();
    for (const [speaker, text] of episode.lines) {
      this.onSpeaker(speaker);
      this.world?.speak(speaker);
      const row = this.agentRow(speaker);
      await this.type(row, text, fast, signal);
      await sleep(fast ? 0 : 450, signal);
    }
    const next = i + 2 <= episodes.length ? `agents ${i + 2} for the next one · ` : "";
    this.print(`${next}ask @bench <question> to talk to one of them`, "hint");
  }

  private agentRow(id: AgentId): HTMLElement {
    const row = el("div", `line agent agent-${id}`);
    row.append(el("span", "speaker", `<${findAgent(id)?.label ?? id}>`), el("span", "said"));
    this.append(row);
    return row.lastElementChild as HTMLElement;
  }

  private async type(target: HTMLElement, text: string, instant: boolean, signal: AbortSignal): Promise<void> {
    if (instant) {
      target.textContent = text;
      return;
    }
    for (let i = 1; i <= text.length; i += 2) {
      target.textContent = text.slice(0, i);
      this.log.scrollTop = this.log.scrollHeight;
      await sleep(14, signal);
    }
    target.textContent = text;
  }

  private async answer(question: string, agent: AgentId | undefined, signal: AbortSignal): Promise<void> {
    const speaker = agent ?? "norm";
    this.onSpeaker(speaker);
    this.world?.speak(speaker);
    if (!liveAnswers()) this.print("offline mode: quoting his record directly", "dim");
    const said = this.agentRow(speaker);
    said.classList.add("streaming");
    let sources: readonly string[] = [];
    try {
      for await (const event of ask(question, agent, signal)) {
        if (event.type === "sources") sources = event.ids;
        else if (event.type === "text") said.textContent += event.text;
        else if (event.type === "error") this.print(event.message, "err");
        this.log.scrollTop = this.log.scrollHeight;
      }
    } finally {
      said.classList.remove("streaming");
    }
    if (sources.length) this.print(`sources: ${sources.join(" · ")}`, "dim");
  }

  private onKey(e: KeyboardEvent): void {
    switch (e.key) {
      case "Enter": {
        const line = this.input.value;
        this.input.value = "";
        void this.run(line);
        break;
      }
      case "ArrowUp":
        if (this.cursor > 0) this.input.value = this.history[--this.cursor] ?? "";
        e.preventDefault();
        break;
      case "ArrowDown":
        this.cursor = Math.min(this.cursor + 1, this.history.length);
        this.input.value = this.history[this.cursor] ?? "";
        e.preventDefault();
        break;
      case "Tab": {
        e.preventDefault();
        this.input.value = complete(this.input.value);
        break;
      }
      case "Escape":
        this.running?.abort();
        break;
      case "l":
        if (e.ctrlKey) {
          e.preventDefault();
          this.log.replaceChildren();
        }
        break;
    }
  }
}

/** Completes the command, or the project after `open`. */
export function complete(value: string): string {
  const parts = value.trimStart().split(/\s+/);
  if (parts.length <= 1) {
    const hits = COMPLETIONS.filter((c) => c.startsWith((parts[0] ?? "").toLowerCase()));
    return hits.length === 1 ? `${hits[0]} ` : value;
  }
  if (parts[0] === "open" && parts.length === 2) {
    const hits = projects.filter((p) => p.id.startsWith(parts[1]!.toLowerCase()));
    return hits.length === 1 ? `open ${hits[0]!.id}` : value;
  }
  if (parts[0] === "ask" && parts.length === 2 && parts[1]!.startsWith("@")) {
    const hits = agents.filter((a) => a.id.startsWith(parts[1]!.slice(1).toLowerCase()));
    return hits.length === 1 ? `ask @${hits[0]!.id} ` : value;
  }
  return value;
}
