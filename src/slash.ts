// The command bar: / or Ctrl/Cmd+K opens it from anywhere on the page. It runs
// the same commands as the agents terminal. A featured project opens its case
// study straight away; everything else runs in the terminal, which comes into
// view. The mark beside the prompt is whoever the line is addressed to, and it
// turns while the visitor types.

import { drawMark, type AgentsUi, type MarkView } from "./agents-ui";
import { el, must, prefersReducedMotion } from "./dom";
import { addressee, destination, suggestions, type Suggestion } from "./palette";

/** How long the mark keeps turning after the last key. */
const SPIN_MS = 700;

export function createSlash(agentsUi: AgentsUi): void {
  const dialog = must<HTMLDialogElement>("#slash");
  const form = must<HTMLFormElement>("#slash-form");
  const input = must<HTMLInputElement>("#slash-input");
  const list = must<HTMLUListElement>("#slash-list");
  const canvas = must<HTMLCanvasElement>("#slash-mark");
  const still = prefersReducedMotion();

  let rows: Suggestion[] = [];
  let chosen = 0;
  let mark: MarkView = { canvas, agent: "norm", yaw: 0.5 };
  let spinUntil = 0;
  let spinning = false;
  let last = 0;

  function spin(now: number): void {
    mark.yaw += (Math.min(0.05, (now - last) / 1000) || 0) * 1.6;
    last = now;
    drawMark(mark);
    if (now < spinUntil && dialog.open) requestAnimationFrame(spin);
    else spinning = false;
  }

  function address(): void {
    const agent = addressee(input.value);
    if (agent !== mark.agent) mark = { canvas, agent, yaw: mark.yaw };
    drawMark(mark);
    if (still) return;
    spinUntil = performance.now() + SPIN_MS;
    if (!spinning) {
      spinning = true;
      last = performance.now();
      requestAnimationFrame(spin);
    }
  }

  function choose(index: number): void {
    chosen = index;
    list.querySelectorAll<HTMLLIElement>("[role=option]").forEach((li, i) => li.setAttribute("aria-selected", String(i === chosen)));
    if (rows.length) {
      input.setAttribute("aria-activedescendant", `slash-${chosen}`);
      list.children[chosen]?.scrollIntoView({ block: "nearest" });
    } else input.removeAttribute("aria-activedescendant");
  }

  function render(): void {
    rows = suggestions(input.value);
    list.replaceChildren(
      ...rows.map((r, i) => {
        const li = el("li", "slash-row", "", { id: `slash-${i}`, role: "option", "aria-selected": "false" });
        li.append(el("span", "slash-run", r.run), el("span", "slash-about", r.about));
        li.addEventListener("pointermove", () => chosen !== i && choose(i));
        // Before the input loses focus, so the click lands on the row.
        li.addEventListener("mousedown", (e) => e.preventDefault());
        li.addEventListener("click", () => go(r.run));
        return li;
      }),
    );
    choose(0);
  }

  function go(line: string): void {
    dialog.close();
    const where = destination(line);
    if (where.kind === "go") {
      location.hash = where.href;
      return;
    }
    if (where.show) {
      if (location.hash === "#agents") must("#agents").scrollIntoView({ behavior: still ? "instant" : "smooth" });
      else location.hash = "#agents";
    }
    agentsUi.exec(line);
  }

  function open(): void {
    if (dialog.open) return;
    input.value = "";
    render();
    dialog.showModal();
    input.focus();
    address();
  }

  form.addEventListener("submit", (e) => {
    e.preventDefault();
    const row = rows[chosen];
    if (row) go(row.run);
  });
  input.addEventListener("input", () => {
    render();
    address();
  });
  input.addEventListener("keydown", (e) => {
    if (!rows.length) return;
    if (e.key === "ArrowDown") {
      e.preventDefault();
      choose((chosen + 1) % rows.length);
    } else if (e.key === "ArrowUp") {
      e.preventDefault();
      choose((chosen - 1 + rows.length) % rows.length);
    }
  });
  // A click outside the panel, on the backdrop, closes it.
  dialog.addEventListener("click", (e) => {
    if (e.target === dialog) dialog.close();
  });
  must("#slash-open").addEventListener("click", open);

  document.addEventListener("keydown", (e) => {
    if (e.defaultPrevented || e.isComposing) return;
    const k = e.key.toLowerCase();
    if (k === "k" && (e.metaKey || e.ctrlKey) && !e.altKey && !e.shiftKey) {
      e.preventDefault();
      if (dialog.open) dialog.close();
      else open();
      return;
    }
    // / opens it, unless the visitor is typing somewhere already.
    if (e.key !== "/" || e.metaKey || e.ctrlKey || e.altKey) return;
    const t = e.target as HTMLElement | null;
    if (t?.closest("input, textarea, select, [contenteditable=''], [contenteditable='true']")) return;
    e.preventDefault();
    open();
  });
}
