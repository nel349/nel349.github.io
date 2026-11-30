// Boots the page: the terminal first, so it works within the first frame, and
// the 3D city behind it once three.js has streamed in.

import "./styles.css";
import { liveAnswers } from "./ask";
import { agents, type AgentId } from "./data/agents";
import { el, must, prefersReducedMotion, sleep } from "./dom";
import { Terminal } from "./terminal";
import { AGENT_COLOR } from "./world/palette";

const CHIPS: ReadonlyArray<readonly [label: string, line: string]> = [
  ["whoami", "whoami"],
  ["projects", "projects"],
  ["agents talk", "agents"],
  ["ask…", "ask "],
  ["experience", "experience"],
  ["contact", "contact"],
];

const BOOT_LINES = [
  "mounting proofs ............ ok",
  "verifying grants ........... ok",
  `waking agents: ${agents.map((a) => a.id).join(" ")}`,
  "lighting the city",
];

const hex = (n: number) => `#${n.toString(16).padStart(6, "0")}`;

function renderRoster(): (speaking: AgentId | undefined) => void {
  const list = must<HTMLUListElement>("#roster");
  const items = new Map<AgentId, HTMLLIElement>();
  for (const a of agents) {
    const li = el("li", "roster-agent");
    li.style.setProperty("--agent", hex(AGENT_COLOR[a.id]));
    li.append(el("span", "roster-dot"), el("span", "roster-name", a.label), el("span", "roster-role", a.role));
    li.addEventListener("click", () => {
      const input = must<HTMLInputElement>("#input");
      input.value = `ask @${a.id} `;
      input.focus();
    });
    items.set(a.id, li);
    list.append(li);
  }
  must("#mode").textContent = liveAnswers() ? "ask · live model" : "ask · offline, quotes his record";
  return (speaking) => {
    for (const [id, li] of items) li.classList.toggle("speaking", id === speaking);
  };
}

function renderChips(term: Terminal, input: HTMLInputElement): void {
  const nav = must("#chips");
  for (const [label, line] of CHIPS) {
    const chip = el("button", "chip", label, { type: "button" });
    chip.addEventListener("click", () => {
      if (line.endsWith(" ")) {
        input.value = line;
        input.focus();
      } else {
        void term.run(line);
      }
    });
    nav.append(chip);
  }
}

async function boot(signal: AbortSignal, progress: () => number): Promise<void> {
  const log = must("#boot-log");
  const fill = must<HTMLElement>("#boot-fill");
  const fast = prefersReducedMotion();
  try {
    for (const line of BOOT_LINES) {
      log.textContent += `${line}\n`;
      fill.style.width = `${Math.round(progress() * 100)}%`;
      await sleep(fast ? 0 : 260, signal);
    }
    // Give the city up to a second more, but never hold the visitor hostage.
    for (let i = 0; i < 10 && progress() < 1; i++) {
      fill.style.width = `${Math.round(progress() * 100)}%`;
      await sleep(100, signal);
    }
    fill.style.width = "100%";
    await sleep(fast ? 0 : 200, signal);
  } catch {
    // Skipped by a key press.
  }
}

function supports3D(): boolean {
  if ("gpu" in navigator) return true;
  try {
    return document.createElement("canvas").getContext("webgl2") !== null;
  } catch {
    return false;
  }
}

async function main(): Promise<void> {
  const input = must<HTMLInputElement>("#input");
  const status = must("#status");
  const setSpeaker = renderRoster();
  const term = new Terminal(must("#log"), input, setSpeaker);
  renderChips(term, input);

  let cityProgress = supports3D() ? 0.2 : 1;
  const skip = new AbortController();
  const skipOnKey = () => skip.abort();
  window.addEventListener("keydown", skipOnKey, { once: true });
  must("#boot").addEventListener("pointerdown", skipOnKey, { once: true });

  if (supports3D()) {
    import("./world/city")
      .then(({ createCity }) => {
        cityProgress = 0.7;
        return createCity({
          canvas: must<HTMLCanvasElement>("#city"),
          still: prefersReducedMotion(),
          onReady: () => {
            cityProgress = 1;
            document.body.classList.add("city-ready");
          },
        });
      })
      .then((world) => term.attachWorld(world))
      .catch((err: unknown) => {
        console.warn("3D city unavailable, staying 2D", err);
        cityProgress = 1;
        document.body.classList.add("city-off");
      });
  } else {
    document.body.classList.add("city-off");
  }

  await boot(skip.signal, () => cityProgress);
  window.removeEventListener("keydown", skipOnKey);
  document.body.classList.add("booted");
  status.textContent = "online";

  // Clicking the log focuses the prompt, unless the visitor is selecting text.
  must("#log").addEventListener("click", () => {
    if (!window.getSelection()?.toString()) input.focus({ preventScroll: true });
  });
  input.focus({ preventScroll: true });
  await term.run("whoami");
}

void main();
