# nel349.github.io

Norman Lopez's resume site. It opens on who he is, then seven featured projects with real screenshots and case studies, the agents that speak for his projects (a scripted conversation, and a box to ask them questions), every project he has built, and his experience. Beside the hero, each featured project is drawn in lines of light by a GPU particle sculpture.

## How it fits together

- `src/data/profile.ts` holds every fact the site states. The page renders it, the browser search reads it, and the Worker retrieves from it, so all three always agree. Change facts there and nowhere else.
- `src/data/agents.ts` holds the agents and their scripted conversations. Every line restates a fact from `profile.ts`.
- `src/main.ts` wires the page and its hash routes (`src/route.ts`: `#work`, `#agents`, and `#/work/<id>` for a case study). `src/views.ts` renders each section from the data, `src/agents-ui.ts` plays the agents' conversation and runs the ask box, and `src/catalog.ts` filters the all-work index.
- `src/chamber/` is the 3D panel (three.js with the WebGPU renderer, falling back to WebGL 2): `shapes.ts` draws each featured project as points along lines, `nav.ts` steps through them, `scene.ts` simulates and renders the particles. There are no model files to load. Without 3D the panel shows the project's screenshot.
- `public/work/` holds the screenshots, captured logged out.
- `worker/` is a Cloudflare Worker for live answers. It finds the passages that answer a question (BM25F over `profile.ts`), gives them to a model with the agent's voice and the grounding rules (`worker/src/prompt.ts`), and sends the answer back with the passages it used. By default the model is Gemma 4 26B, an open model on Workers AI, with its thinking turned off, inside Cloudflare's free daily allocation, with no key; set `PROVIDER = "claude"` to use Claude instead. It accepts only this site's origin and rate-limits each visitor.
- Without the Worker, or when the model fails before answering (the free allocation used up, say), `ask` still works: it quotes the matching passages from the record and says so.
- `.well-known/assetlinks.json` is the Android passkey file for Kuira and Midnight Kicks. The deploy copies it into every build.

## Commands

| Where | Command | What it does |
|---|---|---|
| root | `bun install` | Install the site's dependencies |
| root | `bun run dev` | Run the site at http://localhost:5173 |
| root | `bun run check` | Type check, tests and the production build: what CI runs |
| worker | `bun test` | The Worker's request rules, against the real handler |
| worker | `bunx wrangler dev` | Run the Worker locally; Workers AI calls go to Cloudflare, so it needs `wrangler login` |

## Deploying

1. In the repository's settings, under Pages, set the source to GitHub Actions. From then on every push to `main` runs `.github/workflows/deploy.yml`, which publishes only if every test passes.
2. Worker: `cd worker`, `bunx wrangler login`, then `bunx wrangler deploy`. Only for Claude: `bunx wrangler secret put ANTHROPIC_API_KEY` and `PROVIDER = "claude"`.
3. Put the Worker's URL in the repository variable `VITE_API_BASE` (Settings, Secrets and variables, Actions, Variables), then push or re-run the workflow.

Who answers is set in `worker/wrangler.toml`: `PROVIDER`, then `AI_MODEL` for Workers AI or `CLAUDE_MODEL` for Claude.
