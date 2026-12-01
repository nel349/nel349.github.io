// Wires the page: renders it from the data, routes between the home page and
// the case studies, cycles the 3D panel through the featured work, and starts
// the agents' conversation when its section comes into view. The 3D loads
// last and is optional: without WebGPU or WebGL the panel shows a screenshot.

import "./styles.css";
import { createAgentsUi } from "./agents-ui";
import { type Filter } from "./catalog";
import { initial, reduce, type NavAction, type NavState } from "./chamber/nav";
import type { Panel } from "./chamber/scene";
import { agentFor } from "./data/agents";
import { featured, findProject, shortName } from "./data/profile";
import { el, must, prefersReducedMotion } from "./dom";
import { parseRoute, projectHref, type Route } from "./route";
import { createSlash } from "./slash";
import { bootHero, renderCase, renderExperience, renderFeatured, renderHero, renderIndex } from "./views";

const FEATURED = featured();
const CYCLE_MS = 7000;

let panel: Panel | undefined;
let showing: NavState = initial(FEATURED.length);
let cycling = !prefersReducedMotion();
let filter: Filter = "all";

// ── the 3D panel ────────────────────────────────────────────────────────────

const ticks = FEATURED.map((p, i) => {
  const b = el("button", "tick", String(i + 1).padStart(2, "0"), { type: "button", "aria-label": `Draw ${shortName(p)}` });
  b.addEventListener("click", () => {
    cycling = false; // the visitor took over
    move({ type: "go", index: i });
  });
  return b;
});

function move(action: NavAction): void {
  showing = reduce(showing, action);
  const p = FEATURED[showing.index]!;
  const label = must<HTMLAnchorElement>("#panel-label");
  label.href = projectHref(p.id);
  const draw = el("span", "panel-num");
  draw.append(el("span", "panel-ps", "›", { "aria-hidden": "true" }), document.createTextNode(` draw ${p.id}`));
  label.replaceChildren(draw, el("span", "panel-name", `${shortName(p)} →`));
  ticks.forEach((t, i) => t.setAttribute("aria-current", String(i === showing.index)));
  if (panel) panel.show(p.id);
  else {
    // No 3D: show the project's screenshot in the panel instead.
    const shot = p.feature?.shots[0];
    must<HTMLElement>("#panel").style.backgroundImage = shot ? `url("${import.meta.env.BASE_URL}${shot.src}")` : "";
  }
}

// ── routing ─────────────────────────────────────────────────────────────────

let agentsUi: ReturnType<typeof createAgentsUi>;

function route(): void {
  const r: Route = parseRoute(location.hash, (id) => findProject(id)?.feature !== undefined);
  const home = must<HTMLElement>("#home");
  const caseNode = must<HTMLElement>("#case");
  for (const a of document.querySelectorAll<HTMLAnchorElement>("[data-nav]")) a.toggleAttribute("aria-current", r.page === "home" && a.dataset.nav === r.section);
  if (r.page === "project") {
    const p = findProject(r.id)!;
    renderCase(p, {
      askAbout(project) {
        // After the route has shown the home page again, so the prompt can take focus.
        window.addEventListener("hashchange", () => agentsUi.prefill(agentFor(project.id), `Tell me about ${shortName(project)}`), { once: true });
        location.hash = "#agents";
      },
    });
    home.hidden = true;
    caseNode.hidden = false;
    document.title = `${shortName(p)} · Norman Lopez`;
    window.scrollTo({ top: 0 });
    panel?.setVisible(false);
    return;
  }
  const wasCase = !caseNode.hidden;
  caseNode.hidden = true;
  home.hidden = false;
  document.title = "Norman Lopez · AI agents and zero knowledge";
  if (r.section) document.getElementById(r.section)?.scrollIntoView({ behavior: wasCase || prefersReducedMotion() ? "instant" : "smooth" });
  else if (wasCase) window.scrollTo({ top: 0 });
}

/** Up to the 3D panel, from a case study too. */
function toPanel(): void {
  if (!must<HTMLElement>("#case").hidden) location.hash = "#";
  else window.scrollTo({ top: 0, behavior: prefersReducedMotion() ? "instant" : "smooth" });
}

// ── boot ────────────────────────────────────────────────────────────────────

function supports3D(): boolean {
  if ("gpu" in navigator) return true;
  try {
    return document.createElement("canvas").getContext("webgl2") !== null;
  } catch {
    return false;
  }
}

function pickFilter(f: Filter): void {
  filter = f;
  renderIndex(filter, pickFilter);
}

async function main(): Promise<void> {
  renderHero();
  void bootHero();
  renderFeatured();
  renderIndex(filter, pickFilter);
  renderExperience();
  agentsUi = createAgentsUi({
    onTour() {
      cycling = true;
      toPanel();
      move({ type: "next" });
    },
    onDraw(id) {
      cycling = false; // the visitor chose one: keep it up
      toPanel();
      move({ type: "go", index: FEATURED.findIndex((p) => p.id === id) });
    },
  });
  createSlash(agentsUi);
  must("#panel-ticks").replaceChildren(...ticks);
  move({ type: "go", index: 0 });

  window.addEventListener("hashchange", route);
  route();

  // The conversation starts when its section is on screen.
  new IntersectionObserver(
    (entries) => {
      if (entries.some((e) => e.isIntersecting)) agentsUi.start();
    },
    { threshold: 0.25 },
  ).observe(must("#agents"));

  if (supports3D()) {
    try {
      const { createPanel } = await import("./chamber/scene");
      panel = await createPanel({ canvas: must<HTMLCanvasElement>("#panel-canvas"), still: prefersReducedMotion() });
      must<HTMLElement>("#panel").style.backgroundImage = "";
      document.body.classList.add("has-3d");
      panel.show(FEATURED[showing.index]!.id);
      new IntersectionObserver((entries) => panel?.setVisible(entries.some((e) => e.isIntersecting) && must<HTMLElement>("#case").hidden === true)).observe(must<HTMLElement>("#panel"));
    } catch (err) {
      console.warn("3D unavailable, showing screenshots instead", err);
    }
  }

  setInterval(() => {
    if (cycling && !document.hidden && must<HTMLElement>("#case").hidden) move({ type: "next" });
  }, CYCLE_MS);
}

void main();
