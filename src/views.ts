// Renders the page from the data: hero, featured work, the index, experience,
// and a project's case study. Text always goes in through textContent (see
// dom.ts), so nothing here can inject markup.

import { applyFilter, filterOptions, type Filter } from "./catalog";
import { agentFor, findAgent } from "./data/agents";
import { KIND_LABEL, education, featured, intro, person, projects, proof, roles, shortName, skills, wins, type Link, type Project, type Shot } from "./data/profile";
import { el, must } from "./dom";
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

// ── hero ────────────────────────────────────────────────────────────────────

export function renderHero(): void {
  must("#hero-role").textContent = `Software engineer · ${person.headline.replace(/^Software engineer, /, "")}`;
  must("#hero-line").textContent = intro;
  must("#hero-proof").replaceChildren(...proof.map((p) => el("li", "", p)));
  must("#hero-email").textContent = person.email;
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
      const proofList = el("ul", "proof");
      for (const fact of f.proof) proofList.append(el("li", "", fact));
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
