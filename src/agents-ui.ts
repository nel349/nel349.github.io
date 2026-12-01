// The agents section: a terminal where the agents that speak for his projects
// talk, and then the visitor can type. Each line carries the agent's mark, a
// small dot drawing of its project's sculpture that turns while it speaks, and
// a signal line above the log moves with whoever is typing, agent or visitor.
// Without a live Worker, questions are answered from the page, and it says so.

import { ask, liveAnswers } from "./ask";
import { parse, type Command } from "./commands";
import { episodes, findAgent, projectOf, type AgentId } from "./data/agents";
import { findProject } from "./data/profile";
import { el, must, prefersReducedMotion, sleep } from "./dom";
import { ROUNDS, anotherRound, commit, pickFighters, randomMove, score, verify, type Move } from "./fight";
import { markFor, project } from "./marks";
import type { Exchange } from "./protocol";
import { sourceLinks } from "./sources";
import { afterEpisode, caseStudyOf, contact, eggReply, episodeList, experience, help, projectDetail, projectList, skillList, timecode, whoami, type Block, type Piece } from "./terminal";

/** Shortcuts under the prompt. Each is typed into the prompt and run. */
const KEYS = ["help", "agents 2", "What is Kuira?", "@mandate how is the limit enforced?", "fight", "projects agents"];

/** How long a line stays alone before the next agent starts. */
export function readingMs(text: string): number {
  return Math.min(3800, Math.max(1100, text.length * 24));
}

/** How long an agent's mark turns before its words start. */
export function typingMs(text: string): number {
  return 320 + Math.min(380, text.length * 3);
}

/** How long a line takes to type out: two characters every 16 ms. */
export function revealMs(text: string): number {
  return Math.ceil(text.length / 2) * 16;
}

/** Share of readingMs a conversation waits after each line. */
export const PAUSE = 0.6;

export interface AgentsUiOptions {
  /** Step through the featured work in the 3D panel. */
  onTour(): void;
  /** Show one featured project in the 3D panel. */
  onDraw(projectId: string): void;
}

export interface AgentsUi {
  /** Start the first conversation, once, when the section comes into view. */
  start(): void;
  /** Put a question to an agent in the prompt, ready to send. */
  prefill(agent: AgentId, question: string): void;
  /** Run a line from the command bar, as if typed here. */
  exec(line: string): void;
}

// ── marks and the signal line ───────────────────────────────────────────────

const MARK_PX = 40;
const REST_YAW = 0.5;

export interface MarkView {
  readonly canvas: HTMLCanvasElement;
  readonly agent: AgentId;
  yaw: number;
}

export function drawMark(m: MarkView): void {
  const ctx = m.canvas.getContext("2d");
  if (!ctx) return;
  const dpr = Math.min(window.devicePixelRatio || 1, 2);
  const size = MARK_PX * dpr;
  if (m.canvas.width !== size) m.canvas.width = m.canvas.height = size;
  ctx.clearRect(0, 0, size, size);
  const dots = project(markFor(m.agent), m.yaw);
  const host = m.agent === "norm";
  const half = size / 2;
  const reach = half * 0.86;
  const dot = Math.max(1, dpr * 0.9);
  for (let k = 0; k < dots.length; k += 3) {
    const depth = dots[k + 2]!;
    ctx.fillStyle = host ? `rgba(169, 157, 255, ${0.25 + depth * 0.75})` : `rgba(214, 219, 240, ${0.18 + depth * 0.7})`;
    ctx.fillRect(half + dots[k]! * reach, half - dots[k + 1]! * reach, dot, dot);
  }
}

function createSignal(canvas: HTMLCanvasElement, still: boolean) {
  let energy = 0;
  let phase = 0;
  const spinning = new Set<MarkView>();
  let running = false;
  let last = 0;

  function drawLine(): void {
    const ctx = canvas.getContext("2d");
    if (!ctx) return;
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const w = Math.round(canvas.clientWidth * dpr);
    const h = Math.round(canvas.clientHeight * dpr);
    if (!w || !h) return;
    if (canvas.width !== w || canvas.height !== h) [canvas.width, canvas.height] = [w, h];
    ctx.clearRect(0, 0, w, h);
    const grad = ctx.createLinearGradient(0, 0, w, 0);
    grad.addColorStop(0, "rgba(139, 123, 255, 0)");
    grad.addColorStop(0.5, `rgba(169, 157, 255, ${0.45 + energy * 0.55})`);
    grad.addColorStop(1, "rgba(139, 123, 255, 0)");
    ctx.strokeStyle = grad;
    ctx.lineWidth = dpr;
    ctx.beginPath();
    const amp = (h / 2 - 2 * dpr) * Math.min(1, energy);
    for (let x = 0; x <= w; x += 2 * dpr) {
      const u = x / w;
      // Quiet at the ends, loudest in the middle.
      const env = Math.sin(Math.PI * u);
      const wave = Math.sin(u * 38 + phase * 6) * 0.6 + Math.sin(u * 91 - phase * 9) * 0.3 + Math.sin(u * 13 + phase * 2) * 0.4;
      const y = h / 2 + amp * env * wave * 0.7;
      if (x === 0) ctx.moveTo(x, y);
      else ctx.lineTo(x, y);
    }
    ctx.stroke();
  }

  function tick(now: number): void {
    const dt = Math.min(0.05, (now - last) / 1000 || 0);
    last = now;
    phase += dt;
    energy *= Math.exp(-dt * 3.2);
    for (const m of spinning) {
      m.yaw += dt * 1.6;
      drawMark(m);
    }
    drawLine();
    if (energy > 0.01 || spinning.size > 0) requestAnimationFrame(tick);
    else {
      running = false;
      energy = 0;
      drawLine();
    }
  }

  function wake(): void {
    if (still || running) return;
    running = true;
    last = performance.now();
    requestAnimationFrame(tick);
  }

  drawLine();
  new ResizeObserver(drawLine).observe(canvas);

  return {
    /** Something was typed: make the line move. */
    pulse(amount = 0.18): void {
      energy = Math.min(1, energy + amount);
      wake();
    },
    spin(m: MarkView): void {
      spinning.add(m);
      wake();
    },
    rest(m: MarkView): void {
      spinning.delete(m);
      drawMark(m);
    },
  };
}

// ── the terminal ────────────────────────────────────────────────────────────

export function createAgentsUi(options: AgentsUiOptions): AgentsUi {
  const log = must<HTMLDivElement>("#console-log");
  const form = must<HTMLFormElement>("#console-form");
  const input = must<HTMLInputElement>("#console-input");
  const still = prefersReducedMotion();
  const signal = createSignal(must<HTMLCanvasElement>("#signal"), still);
  const opened = performance.now();
  const history: string[] = [];
  let back = 0;
  let busy: AbortController | undefined;
  let started = false;
  /** The last question answered and its answer, sent with the next question. */
  let lastExchange: Exchange | undefined;

  const mode = must("#console-mode");
  mode.replaceChildren(document.createTextNode(liveAnswers() ? "live" : "offline"), el("span", "mode-more", liveAnswers() ? " · an AI model, from this page" : " · answers from this page"));
  must("#console").classList.toggle("live", liveAnswers());
  must("#ask-mode").textContent = liveAnswers()
    ? "An AI model answers, using only the facts on this page, and links the projects it used. If it is resting, the closest passages answer instead."
    : "Live answers from Claude are off for now. Questions get the passages on this page that best match them.";

  // ── output ──

  const nearEnd = (): boolean => log.scrollHeight - log.scrollTop - log.clientHeight < 96;

  /** The last agent row, while nothing else has been printed after it. */
  let lastRow: { readonly agent: AgentId; readonly body: HTMLDivElement; readonly mark: MarkView; readonly row: HTMLElement; readonly role: HTMLElement } | undefined;

  /** Follow the newest line only if the visitor hasn't scrolled up to read. */
  function append(node: HTMLElement): void {
    const follow = nearEnd();
    if (node !== lastRow?.row) lastRow = undefined;
    log.append(node);
    if (follow) log.scrollTop = log.scrollHeight;
  }

  function piece(p: Piece): Node {
    if (typeof p === "string") return document.createTextNode(p);
    if ("href" in p) return el("a", "out-link", p.external ? `${p.text} ↗` : p.text, p.external ? { href: p.href, target: "_blank", rel: "noopener noreferrer" } : { href: p.href });
    return runButton(p.text, p.run);
  }

  function runButton(text: string, command: string): HTMLButtonElement {
    const b = el("button", "run", text, { type: "button" });
    b.addEventListener("click", () => {
      started = true; // the visitor chose something: the opening conversation must not play over it
      void typeAndRun(command);
    });
    return b;
  }

  function print(blocks: readonly Block[]): void {
    for (const b of blocks) {
      if (b.kind === "line") {
        const p = el("p", `out${b.tone ? ` ${b.tone}` : ""}`);
        p.append(...b.pieces.map(piece));
        append(p);
      } else {
        const t = el("div", "out-table");
        for (const [k, v] of b.rows) {
          const kc = el("span", "out-k");
          kc.append(piece(k));
          const vc = el("span", "out-v");
          vc.append(piece(v));
          t.append(kc, vc);
        }
        append(t);
      }
    }
  }

  const err = (message: string): void => print([{ kind: "line", tone: "err", pieces: [message] }]);

  function echo(text: string): void {
    const p = el("p", "echo");
    p.append(el("span", "echo-ps", "you ›"), document.createTextNode(` ${text}`));
    append(p);
  }

  /**
   * One agent's row: its timecode, its mark and its name, with the words to
   * come. A second line from the same agent joins the row it is already in.
   */
  function speaker(agent: AgentId, role?: string): { text: HTMLParagraphElement; body: HTMLDivElement; mark: MarkView; role: HTMLElement } {
    if (lastRow?.agent === agent && role === undefined && log.lastElementChild === lastRow.row) {
      const text = el("p", "say-text");
      // Before the row's link, so the link stays under everything the agent said.
      lastRow.body.insertBefore(text, lastRow.body.querySelector(":scope > .run"));
      return { text, body: lastRow.body, mark: lastRow.mark, role: lastRow.role };
    }
    const a = findAgent(agent);
    const row = el("div", `say${agent === "norm" ? " host" : ""}`);
    const canvas = el("canvas", "mark", "", { "aria-hidden": "true" });
    const mark: MarkView = { canvas, agent, yaw: REST_YAW };
    const body = el("div", "say-body");
    const who = el("p", "say-who", a?.label ?? agent);
    const roleNode = el("span", "say-role", role ?? a?.role ?? "");
    who.append(roleNode);
    const text = el("p", "say-text");
    body.append(who, text);
    row.append(el("span", "say-time", timecode(performance.now() - opened)), canvas, body);
    append(row);
    lastRow = { agent, body, mark, row, role: roleNode };
    drawMark(mark);
    return { text, body, mark, role: roleNode };
  }

  async function typeOut(target: HTMLElement, text: string, abort: AbortSignal): Promise<void> {
    if (still) {
      target.textContent += text;
      return;
    }
    for (let i = 0; i < text.length; i += 2) {
      const follow = nearEnd();
      target.textContent += text.slice(i, i + 2);
      if (follow) log.scrollTop = log.scrollHeight;
      signal.pulse(0.05);
      await sleep(16, abort);
    }
  }

  /** An agent speaks: its mark turns, then its words type out. */
  async function say(agent: AgentId, text: string, abort: AbortSignal, withLink = false): Promise<void> {
    const s = speaker(agent);
    s.text.classList.add("typing");
    signal.spin(s.mark);
    try {
      if (!still) await sleep(typingMs(text), abort);
      await typeOut(s.text, text, abort);
    } finally {
      s.text.classList.remove("typing");
      signal.rest(s.mark);
    }
    const pid = projectOf(agent);
    if (withLink && pid && findProject(pid)) s.body.append(runButton(`open ${pid}`, `open ${pid}`));
  }

  // ── commands ──

  async function playEpisode(index: number, abort: AbortSignal): Promise<void> {
    const e = episodes[index]!;
    print([{ kind: "line", tone: "head", pieces: [`${index + 1} / ${episodes.length} · ${e.title}`] }]);
    const spoke = new Set<AgentId>();
    for (const [who, text] of e.lines) {
      await say(who, text, abort, !spoke.has(who));
      spoke.add(who);
      if (!still) await sleep(readingMs(text) * PAUSE, abort);
    }
    print([afterEpisode(index)]);
  }

  async function answer(question: string, agent: AgentId | undefined, abort: AbortSignal): Promise<void> {
    const who = agent ?? "norm";
    const s = speaker(who, liveAnswers() ? undefined : "quoting this page");
    s.text.classList.add("typing");
    signal.spin(s.mark);
    let sources: readonly string[] = [];
    let said = "";
    let failed = false;
    try {
      for await (const e of ask(question, who, abort, lastExchange)) {
        if (e.type === "sources") sources = e.ids;
        else if (e.type === "offline") s.role.textContent = "live answers are resting · quoting this page";
        else if (e.type === "text") {
          said += e.text;
          await typeOut(s.text, e.text, abort);
        } else if (e.type === "error") {
          failed = true;
          err(e.message);
        }
      }
      // Only a whole answer becomes the context for the next question.
      if (said !== "" && !failed) lastExchange = { question, answer: said };
    } catch (e) {
      if (!abort.aborted) err("The agents lost the signal. Try again.");
      console.warn(e);
    } finally {
      s.text.classList.remove("typing");
      signal.rest(s.mark);
    }
    const links = sourceLinks(sources);
    if (links.length) print([{ kind: "line", tone: "dim", pieces: ["sources  ", ...links.flatMap((l, i): Piece[] => [...(i ? ["  ·  "] : []), { text: l.label, href: l.href }])] }]);
  }

  /** Turn one string into another, a few characters at a time, through hex noise. */
  async function decode(node: HTMLElement, from: string, to: string, abort: AbortSignal): Promise<void> {
    if (still) {
      node.textContent = to;
      return;
    }
    const hex = "0123456789abcdef";
    const steps = 18;
    for (let i = 1; i <= steps; i++) {
      const settled = Math.round((to.length * i) / steps);
      const noise = Array.from({ length: Math.max(0, Math.min(from.length, to.length) - settled) }, () => hex[Math.floor(Math.random() * 16)]).join("");
      node.textContent = to.slice(0, settled) + noise;
      signal.pulse(0.04);
      await sleep(28, abort);
    }
    node.textContent = to;
  }

  function secureRandom(): number {
    return crypto.getRandomValues(new Uint32Array(1))[0]! / 4294967296;
  }

  async function fight(args: readonly string[], abort: AbortSignal): Promise<void> {
    const pick = pickFighters(args, secureRandom);
    if (pick.kind === "error") return err(pick.message);
    const { a, b } = pick;
    await say("norm", `${a} against ${b}, ${ROUNDS} rounds. Each round, both commit an attack and a guard: high, mid or low. A guard at the same height blocks. Tied after ${ROUNDS}, it goes to sudden death.`, abort);
    let [sa, sb] = [0, 0];
    for (let r = 1; anotherRound(r, sa, sb); r++) {
      const [ma, mb]: [Move, Move] = [randomMove(secureRandom), randomMove(secureRandom)];
      const [ca, cb] = await Promise.all([commit(ma), commit(mb)]);
      print([{ kind: "line", tone: "head", pieces: [r > ROUNDS ? `sudden death · round ${r}` : `round ${r}`] }]);
      const shown = (c: string): string => `commits ${c.slice(0, 24)}…`;
      const table = el("div", "out-table");
      const cells = [a, b].map((who, i) => {
        const v = el("span", "out-v", shown(i ? cb : ca));
        table.append(el("span", "out-k", who), v);
        return v;
      });
      append(table);
      signal.pulse(0.6);
      if (!still) await sleep(1100, abort);
      const [okA, okB] = await Promise.all([verify(ma, ca), verify(mb, cb)]);
      const [pa, pb] = score(ma, mb);
      sa += pa;
      sb += pb;
      const reveal = (m: Move, ok: boolean): string => `${m.attack} attack, ${m.guard} guard · ${ok ? "✓ matches its commit" : "✗ does not match its commit"}`;
      // Each commitment unscrambles into the move it hid.
      await Promise.all([decode(cells[0]!, shown(ca), reveal(ma, okA), abort), decode(cells[1]!, shown(cb), reveal(mb, okB), abort)]);
      print([{ kind: "line", pieces: [`${a} ${pa ? "lands" : "is blocked"}, ${b} ${pb ? "lands" : "is blocked"}. ${a} ${sa}, ${b} ${sb}.`] }]);
      signal.pulse(0.9);
      if (!still) await sleep(900, abort);
    }
    if (sa === sb) await say("norm", `A draw, ${sa} to ${sb}. Every reveal matched its commit.`, abort);
    else {
      const [winner, hi, lo] = sa > sb ? [a, sa, sb] : [b, sb, sa];
      await say(winner, `${hi} to ${lo}. Every move I made matched the hash I committed first.`, abort);
    }
    print([{ kind: "line", tone: "dim", pieces: ["AFL's fighters use hidden moves too, chosen by their owners' AI: ", { text: "open afl", run: "open afl" }, ". Or ", { text: "fight", run: "fight" }, " again."] }]);
  }

  async function execute(cmd: Command, abort: AbortSignal): Promise<void> {
    switch (cmd.kind) {
      case "empty":
        return;
      case "error":
        return err(cmd.message);
      case "help":
        return print(help());
      case "whoami":
        return print(whoami());
      case "projects":
        return print(projectList(cmd.filter));
      case "experience":
        return print(experience());
      case "skills":
        return print(skillList());
      case "contact":
        return print(contact());
      case "clear":
        log.replaceChildren();
        lastExchange = undefined;
        return;
      case "tour":
        print([{ kind: "line", tone: "dim", pieces: ["Stepping through the featured work, up top."] }]);
        options.onTour();
        return;
      case "draw": {
        const p = findProject(cmd.projectId)!;
        print([{ kind: "line", tone: "dim", pieces: [`Drawing ${p.name}, up top.`] }]);
        options.onDraw(p.id);
        return;
      }
      case "open": {
        const p = findProject(cmd.projectId)!;
        const href = caseStudyOf(p);
        if (!href) return print(projectDetail(p));
        print([{ kind: "line", tone: "dim", pieces: [`Opening the ${p.name} case study.`] }]);
        location.hash = href;
        return;
      }
      case "agents":
        if (cmd.episode === undefined) return print(episodeList());
        if (cmd.episode > episodes.length) return err(`There are ${episodes.length} conversations: agents 1 to agents ${episodes.length}.`);
        return playEpisode(cmd.episode - 1, abort);
      case "ask":
        return answer(cmd.question, cmd.agent, abort);
      case "fight":
        return fight(cmd.args, abort);
      case "egg": {
        const r = eggReply(cmd.egg);
        if (r.say) await say(r.say[0], r.say[1], abort);
        print(r.blocks);
        if (r.then === "all") {
          if (!still) await sleep(900, abort);
          location.hash = "#all";
        }
        return;
      }
    }
  }

  /** Stop whatever is playing and take over. */
  function takeOver(): AbortSignal {
    busy?.abort();
    busy = new AbortController();
    return busy.signal;
  }

  async function run(line: string, abort = takeOver()): Promise<void> {
    const text = line.trim();
    if (text) {
      history.push(text);
      back = history.length;
      echo(text);
    }
    try {
      await execute(parse(text), abort);
    } catch {
      // Interrupted by the next command.
    }
  }

  /** Type a command into the prompt, as if by hand, then run it. */
  async function typeAndRun(command: string): Promise<void> {
    const abort = takeOver();
    input.value = "";
    try {
      if (!still) {
        for (const ch of command) {
          input.value += ch;
          signal.pulse(0.12);
          await sleep(28, abort);
        }
        await sleep(160, abort);
      }
    } catch {
      return;
    }
    input.value = "";
    await run(command, abort);
  }

  form.addEventListener("submit", (e) => {
    e.preventDefault();
    started = true;
    const line = input.value;
    input.value = "";
    void run(line);
  });
  input.addEventListener("input", () => {
    started = true; // the opening conversation would clear what they are typing
    signal.pulse(0.14);
  });
  input.addEventListener("keydown", (e) => {
    if (e.key === "ArrowUp" && back > 0) {
      e.preventDefault();
      input.value = history[--back]!;
    } else if (e.key === "ArrowDown" && back < history.length) {
      e.preventDefault();
      back++;
      input.value = history[back] ?? "";
    }
  });
  // A click in the log puts the visitor at the prompt, unless they are selecting text or clicking something.
  log.addEventListener("click", (e) => {
    if ((e.target as HTMLElement).closest("a, button") || getSelection()?.toString()) return;
    input.focus({ preventScroll: true });
  });

  must("#console-keys").replaceChildren(...KEYS.map((k) => runButton(k, k)));

  return {
    start() {
      if (started) return;
      started = true;
      void typeAndRun("agents 1");
    },
    prefill(agent, question) {
      takeOver();
      started = true; // the visitor came with a question: don't play over it
      input.value = `@${agent} ${question}`;
      input.focus({ preventScroll: true });
    },
    exec(line) {
      started = true; // the visitor chose something: don't play the opening over it
      void run(line);
    },
  };
}
