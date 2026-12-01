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
/** How much a phone's keyboard shrinks the screen, at the least. */
const KEYBOARD_PX = 80;
/** The longest to wait for the keyboard to go before scrolling anyway. */
const KEYBOARD_WAIT_MS = 600;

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

  /** Scroll the list, and only the list, so the chosen row shows. scrollIntoView would move the page too. */
  function keepInList(row: HTMLElement | undefined): void {
    if (!row) return;
    const top = row.offsetTop - list.offsetTop;
    if (top < list.scrollTop) list.scrollTop = top;
    else if (top + row.offsetHeight > list.scrollTop + list.clientHeight) list.scrollTop = top + row.offsetHeight - list.clientHeight;
  }

  function choose(index: number): void {
    chosen = index;
    list.querySelectorAll<HTMLLIElement>("[role=option]").forEach((li, i) => li.setAttribute("aria-selected", String(i === chosen)));
    if (rows.length) {
      input.setAttribute("aria-activedescendant", `slash-${chosen}`);
      keepInList(list.children[chosen] as HTMLElement | undefined);
    } else input.removeAttribute("aria-activedescendant");
  }

  function render(): void {
    rows = suggestions(input.value);
    list.replaceChildren(
      ...rows.map((r, i) => {
        const li = el("li", "slash-row", "", { id: `slash-${i}`, role: "option", "aria-selected": "false" });
        li.append(el("span", "slash-run", r.run), el("span", "slash-about", r.about));
        // A mouse chooses by hovering; a finger chooses by tapping.
        li.addEventListener("pointermove", (e) => e.pointerType === "mouse" && chosen !== i && choose(i));
        // Before the input loses focus, so the click lands on the row.
        li.addEventListener("mousedown", (e) => e.preventDefault());
        li.addEventListener("click", () => void go(r.run));
        return li;
      }),
    );
    choose(0);
  }

  // Where the page was when the bar opened. Phones scroll the page to the
  // focused input, so it is put back on close, unless a command moves it.
  let keptY = 0;
  let locked = false;

  function lock(): void {
    keptY = window.scrollY;
    locked = true;
    document.documentElement.classList.add("slash-locked");
  }

  function unlock(): void {
    if (!locked) return;
    locked = false;
    document.documentElement.classList.remove("slash-locked");
    if (window.scrollY !== keptY) window.scrollTo({ top: keptY, behavior: "instant" });
  }

  /**
   * Resolves once a phone's keyboard has gone. Closing it resizes the page,
   * which stops a scroll that is under way, so scrolling waits for it.
   */
  function keyboardGone(): Promise<void> {
    const vv = window.visualViewport;
    if (!vv || vv.height >= window.innerHeight - KEYBOARD_PX) return Promise.resolve();
    return new Promise((resolve) => {
      const done = (): void => {
        clearTimeout(timer);
        vv.removeEventListener("resize", onResize);
        resolve();
      };
      const onResize = (): void => {
        if (vv.height >= window.innerHeight - KEYBOARD_PX) done();
      };
      const timer = setTimeout(done, KEYBOARD_WAIT_MS);
      vv.addEventListener("resize", onResize);
    });
  }

  async function go(line: string): Promise<void> {
    input.blur();
    dialog.close();
    unlock(); // first, so the command's own scrolling starts from where the visitor was
    const where = destination(line);
    if (where.kind === "go") {
      await keyboardGone();
      location.hash = where.href;
      return;
    }
    agentsUi.exec(line);
    if (!where.show) return;
    await keyboardGone();
    // Off a case study, the home page comes back first, at the agents.
    if (!must<HTMLElement>("#case").hidden) {
      const routed = new Promise((r) => window.addEventListener("hashchange", r, { once: true }));
      location.hash = "#agents";
      await routed;
    }
    // The terminal's prompt at the bottom of the screen, so the answer shows above it.
    requestAnimationFrame(() => must("#console").scrollIntoView({ block: "end", behavior: still ? "instant" : "smooth" }));
  }

  function open(): void {
    if (dialog.open) return;
    input.value = "";
    render();
    lock();
    dialog.showModal();
    input.focus({ preventScroll: true });
    address();
  }

  form.addEventListener("submit", (e) => {
    e.preventDefault();
    const row = rows[chosen];
    if (row) void go(row.run);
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
  // Esc, Ctrl/Cmd+K and the backdrop close it without running anything.
  dialog.addEventListener("close", unlock);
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
