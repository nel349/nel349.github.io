# nel349.github.io

Norman Lopez's resume site: a terminal over a procedural 3D night city, where agents talk about his work and answer questions about it.

## How it fits together

- `src/data/profile.ts` holds every fact the site states. The terminal renders it, the browser search reads it, and the Worker retrieves from it, so all three always agree. Change facts there and nowhere else.
- `src/data/agents.ts` holds the agents and their scripted conversations. Every line restates a fact from `profile.ts`.
- `src/terminal.ts` and `src/commands.ts` are the terminal; `src/world/` is the 3D city (three.js with the WebGPU renderer, falling back to WebGL 2). The city is generated in code, so there are no model files to load.
- `worker/` is a Cloudflare Worker that holds the Claude API key. It finds the passages that answer a question (BM25 over `profile.ts`) and streams a grounded answer back. It accepts only this site's origin and rate-limits each visitor.
- Without the Worker, `ask` still works: it quotes the matching passages from the record.
- `.well-known/assetlinks.json` is the Android passkey file for Kuira and Midnight Kicks. The deploy copies it into every build.

## Commands

| Where | Command | What it does |
|---|---|---|
| root | `bun install` | Install the site's dependencies |
| root | `bun run dev` | Run the site at http://localhost:5173 |
| root | `bun run check` | Type check, tests and the production build: what CI runs |
| worker | `bun test` | The Worker's request rules, against the real handler |
| worker | `bunx wrangler dev` | Run the Worker locally (needs `worker/.dev.vars` with `ANTHROPIC_API_KEY`) |

## Deploying

1. In the repository's settings, under Pages, set the source to GitHub Actions. From then on every push to `main` runs `.github/workflows/deploy.yml`, which publishes only if every test passes.
2. Worker: `cd worker`, `bunx wrangler login`, `bunx wrangler secret put ANTHROPIC_API_KEY`, then `bunx wrangler deploy`.
3. Put the Worker's URL in the repository variable `VITE_API_BASE` (Settings, Secrets and variables, Actions, Variables), then push or re-run the workflow.

The model is set by `MODEL` in `worker/wrangler.toml`.
