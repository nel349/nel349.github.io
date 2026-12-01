// Renders the page from the data: hero, featured work, the index, experience,
// and a project's case study. Text always goes in through textContent (see
// dom.ts), so nothing here can inject markup.

import { applyFilter, filterOptions, type Filter } from "./catalog";
import { agentFor, findAgent } from "./data/agents";
import { KIND_LABEL, education, featured, intro, person, projects, proof, roles, shortName, skills, wins, type Link, type Project, type RunLog, type Shot } from "./data/profile";
import { el, must, prefersReducedMotion, sleep } from "./dom";
import { boot } from "./terminal";
import { projectHref, sectionHref } from "./route";

const num = (i: number): string => String(i + 1).padStart(2, "0");

function outbound(l: Link, className = "chip"): HTMLAnchorElement {
  return el("a", className, `${l.label} ↗`, { href: l.url, target: "_blank", rel: "noopener noreferrer" });
}

function picture(s: Shot, eager = false): HTMLImageElement {
  return el("img", "shot", "", {
    src: `${import.meta.env.BASE_URL}${s.src}`,
    alt: s.alt,
    width: String(s.width),
    height: String(s.height),
    loading: eager ? "eager" : "lazy",
    decoding: "async",
  });
}

/** Armet OS has no screenshots: its repository is private. Its idea fits in a diagram. */
function intentDiagram(): HTMLElement {
  const steps: ReadonlyArray<readonly [string, string]> = [
    ["Intent", "An agent asks for an effect"],
    ["Check", "The effect is checked"],
    ["Log", "Every effect is logged"],
    ["Gate", "Irreversible effects wait for a person"],
  ];
  const ol = el("ol", "intent", "", { "aria-label": "How Armet OS handles what an agent asks for" });
  for (const [k, v] of steps) {
    const li = el("li");
    li.append(el("span", "intent-k", k), el("span", "intent-v", v));
    ol.append(li);
  }
  const box = el("div", "diagram");
  box.append(ol, el("p", "diagram-note", "Private repository · no screenshots"));
  return box;
}

/** How long each line of a run log waits before the next one shows. */
const RUN_STEP_MS = 420;

/** A run of the project, step by step, in the terminal's type. */
function runLog(r: RunLog): HTMLElement {
  const box = el("div", "run-log");
  const head = el("p", "run-head");
  head.append(el("span", "", `Run log · ${r.where}`), el("span", "run-hint", "replays when it scrolls into view"));
  const ol = el("ol", "run-lines", "", { "aria-label": `A run of it on ${r.where}` });
  const cmd = el("li", "run-cmd");
  cmd.append(el("span", "run-ps", "›", { "aria-hidden": "true" }), document.createTextNode(` ${r.command}`));
  ol.append(cmd);
  for (const s of r.steps) {
    const li = el("li", `run-step${s.ok ? "" : " refused"}`);
    const result = s.href ? el("a", "run-result", s.result, { href: s.href, target: "_blank", rel: "noopener noreferrer" }) : el("span", "run-result", s.result);
    li.append(el("span", "run-verb", s.verb), el("span", "run-what", s.what), result);
    ol.append(li);
  }
  box.append(head, ol);
  return box;
}

/** Each time a run log comes into view, its lines show again one after another. */
function replay(logs: readonly HTMLElement[]): void {
  if (prefersReducedMotion() || logs.length === 0) return;
  const timers = new Map<Element, number[]>();
  const seen = new IntersectionObserver(
    (entries) => {
      for (const e of entries) {
        for (const t of timers.get(e.target) ?? []) clearTimeout(t);
        const lines = [...e.target.querySelectorAll("li")];
        if (!e.isIntersecting) {
          // Off screen: hide the lines again, ready for the next time.
          for (const li of lines) li.classList.remove("shown");
          continue;
        }
        timers.set(
          e.target,
          lines.map((li, i) => window.setTimeout(() => li.classList.add("shown"), 200 + i * RUN_STEP_MS)),
        );
      }
    },
    { threshold: 0.6 },
  );
  for (const log of logs) {
    log.classList.add("replays");
    seen.observe(log);
  }
}

// ── hero ────────────────────────────────────────────────────────────────────

export function renderHero(): void {
  const b = boot();
  const cmd = el("p", "boot-cmd");
  cmd.append(el("span", "boot-ps", "›", { "aria-hidden": "true" }), el("span", "boot-typed", ` ${b.command}`));
  const rows = el("dl", "boot-rows");
  for (const [k, v] of b.rows) {
    const dd = el("dd", "", v);
    if (k === "agents") dd.append(" · ", el("a", "boot-link", "talk to them ↓", { href: sectionHref("agents") }));
    const row = el("div", "boot-row");
    row.append(el("dt", "", k), dd);
    rows.append(row);
  }
  must("#hero-boot").replaceChildren(cmd, rows);
  // Read in full by screen readers; the visible copy below types out.
  const line = must("#hero-line");
  line.replaceChildren(el("span", "visually-hidden", intro), el("span", "hero-typed", intro, { "aria-hidden": "true" }), el("span", "caret", "", { "aria-hidden": "true" }), el("span", "hero-untyped", "", { "aria-hidden": "true" }));
  must("#hero-proof").replaceChildren(...proof.map((p) => el("li", "", p)));
  must("#hero-email").textContent = person.email;
}

/** The boot lines' pace: two characters every 16 ms, as in the agents terminal. */
const TYPE_MS = 16;
/** How long the caret blinks after the sentence before it stops. */
const CARET_MS = 2400;

/** Run whoami once as the page opens: the lines appear, then the sentence types out and the caret stops. */
export async function bootHero(): Promise<void> {
  const hero = must(".hero-text");
  const caret = must(".hero-text .caret");
  if (prefersReducedMotion()) return caret.remove();
  const typed = must(".hero-typed");
  const untyped = must(".hero-untyped");
  const command = must(".boot-typed");
  const rows = [...hero.querySelectorAll<HTMLElement>(".boot-row")];
  const full = command.textContent ?? "";
  hero.classList.add("booting");
  command.textContent = "";
  typed.textContent = "";
  untyped.textContent = intro; // keeps the sentence's space, so nothing below it moves
  for (let i = 0; i < full.length; i += 2) {
    command.textContent = full.slice(0, i + 2);
    await sleep(TYPE_MS * 2);
  }
  for (const r of rows) {
    await sleep(140);
    r.classList.add("shown");
  }
  for (let i = 0; i < intro.length; i += 2) {
    typed.textContent = intro.slice(0, i + 2);
    untyped.textContent = intro.slice(i + 2);
    await sleep(TYPE_MS);
  }
  hero.classList.remove("booting");
  await sleep(CARET_MS);
  caret.remove();
}

// ── featured ────────────────────────────────────────────────────────────────

export function renderFeatured(): void {
  const list = featured();
  must("#work-count").textContent = `${list.length} projects`;
  must("#featured").replaceChildren(
    ...list.map((p, i) => {
      const f = p.feature!;
      const art = el("article", "feature", "", { id: `feature-${p.id}` });
      const text = el("div", "feature-text");
      const proofList = f.run ? runLog(f.run) : el("ul", "proof");
      if (!f.run) for (const fact of f.proof) proofList.append(el("li", "", fact));
      const links = el("div", "chip-row");
      links.append(el("a", "chip solid", "Case study →", { href: projectHref(p.id) }), ...p.links.map((l) => outbound(l)));
      const title = el("h3", "feature-name");
      title.append(el("a", "", shortName(p), { href: projectHref(p.id) }));
      text.append(el("p", "eyebrow", `${num(i)} · ${KIND_LABEL[p.kind]}`), title, el("p", "feature-line", p.oneLiner), proofList, el("p", "stack", p.stack), links);
      const media = el("a", "feature-media", "", { href: projectHref(p.id), "aria-label": `${shortName(p)} case study` });
      media.append(f.shots[0] ? picture(f.shots[0]) : intentDiagram());
      art.append(text, media);
      return art;
    }),
  );
  replay([...document.querySelectorAll<HTMLElement>("#featured .run-log")]);
  must("#all-link").textContent = `All ${projects.length} projects →`;
}

// ── index ───────────────────────────────────────────────────────────────────

export function renderIndex(filter: Filter, onPick: (f: Filter) => void): void {
  const shown = applyFilter(projects, filter);
  must("#all-count").textContent = `${shown.length} of ${projects.length} projects`;
  must("#filters").replaceChildren(
    ...filterOptions(projects).map((o) => {
      const b = el("button", "filter", "", { type: "button", role: "radio", "aria-checked": String(o.filter === filter) });
      b.append(document.createTextNode(`${o.label} `), el("span", "count", String(o.count)));
      b.addEventListener("click", () => onPick(o.filter));
      return b;
    }),
  );
  must("#index").replaceChildren(
    ...shown.map((p) => {
      const li = el("li", "row");
      const name = p.feature ? el("a", "row-name", shortName(p), { href: projectHref(p.id) }) : el("span", "row-name", shortName(p));
      const links = el("span", "row-links");
      if (p.feature) links.append(el("a", "chip", "Case study", { href: projectHref(p.id) }));
      links.append(...p.links.map((l) => outbound(l)));
      if (!p.feature && p.links.length === 0) links.append(el("span", "row-private", "Private repository"));
      li.append(name, el("span", "row-line", p.oneLiner), el("span", "row-kind", KIND_LABEL[p.kind]), links);
      return li;
    }),
  );
}

// ── experience ──────────────────────────────────────────────────────────────

const WORKS_WITH = ["Agents", "Zero knowledge", "Mobile", "Languages"];

export function renderExperience(): void {
  must("#timeline").replaceChildren(
    ...roles.map((r) => {
      const li = el("li");
      const body = el("span", "tl-body");
      const head = el("span", "tl-title", r.title);
      head.append(el("span", "tl-org", ` · ${r.org}`));
      body.append(head, el("span", "tl-note", r.points.join(" ")));
      li.append(el("span", "tl-dates", r.dates), body);
      return li;
    }),
  );
  must("#education").textContent = education;
  must("#wins").replaceChildren(
    ...wins.map((w) => {
      const li = el("li");
      li.append(el("span", "win-event", w.event), el("span", "win-result", w.result));
      return li;
    }),
  );
  const dl = must("#skills");
  dl.replaceChildren();
  for (const s of skills.filter((s) => WORKS_WITH.includes(s.group))) dl.append(el("dt", "", s.group), el("dd", "", s.items));
  must("#contact-where").textContent = `Based in ${person.location}. Open to roles in AI agents, zero knowledge and mobile.`;
  must("#contact-email").textContent = person.email;
  must("#contact-links").replaceChildren(...person.links.map((l) => outbound(l)));
}

// ── case study ──────────────────────────────────────────────────────────────

export interface CaseActions {
  /** Ask the project's agent about it, in the agents section. */
  askAbout(project: Project): void;
}

export function renderCase(p: Project, actions: CaseActions): void {
  const list = featured();
  const i = list.findIndex((x) => x.id === p.id);
  const f = p.feature!;
  const next = list[(i + 1) % list.length]!;
  const node = must("#case");

  const back = el("a", "back", "← All featured work", { href: sectionHref("work") });
  const head = el("header", "case-head");
  const titles = el("div");
  titles.append(el("p", "eyebrow", `${num(i)} · ${KIND_LABEL[p.kind]}`), el("h1", "case-name", shortName(p)), el("p", "case-line", p.oneLiner));
  const links = el("div", "chip-row");
  links.append(...p.links.map((l, k) => outbound(l, k === 0 ? "btn primary" : "btn")));
  head.append(titles, links);

  const figure = (s: Shot, k: number, eager: boolean): HTMLElement => {
    const fig = el("figure", "case-shot");
    const cap = el("figcaption");
    cap.append(el("span", "", s.caption), el("span", "", num(k)));
    fig.append(picture(s, eager), cap);
    return fig;
  };

  const story = el("div", "case-story");
  const prose = el("div", "prose");
  for (const t of p.body) prose.append(el("p", "", t));
  const agent = findAgent(agentFor(p.id));
  const askBtn = el("button", "btn", `Ask ${agent?.label ?? "the agents"} about ${shortName(p)} →`, { type: "button" });
  askBtn.addEventListener("click", () => actions.askAbout(p));
  prose.append(askBtn);
  const dl = el("dl", "facts");
  for (const [k, v] of [...f.facts, ["Stack", p.stack] as const]) dl.append(el("dt", "", k), el("dd", "", v));
  story.append(prose, dl);

  const [first, ...rest] = f.shots;
  const nextLink = el("a", "next", "", { href: projectHref(next.id) });
  nextLink.append(el("span", "eyebrow", "Next project"), el("span", "next-name", `${shortName(next)} →`));

  node.replaceChildren(back, head, first ? figure(first, 0, true) : intentDiagram(), story, ...rest.map((s, k) => figure(s, k + 1, false)), nextLink);
}
