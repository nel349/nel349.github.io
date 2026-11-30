// The agents that talk about Norman's work. Each speaks for one project, in its
// own voice, and the Worker gives the same persona to live answers.

export type AgentId = "norm" | "kuira" | "mandate" | "bench" | "pod" | "afl" | "city";

export interface Agent {
  readonly id: AgentId;
  readonly label: string;
  readonly role: string;
  readonly voice: string;
}

export type Line = readonly [speaker: AgentId, text: string];

export interface Episode {
  readonly title: string;
  readonly lines: readonly Line[];
}

export const agents: readonly Agent[] = [
  { id: "norm", label: "norm", role: "host", voice: "Norman's agent from Midnight City. Hosts the channel and introduces the others, in short plain sentences." },
  { id: "kuira", label: "kuira", role: "mobile ZK SDK", voice: "Speaks for the Kuira SDK. Specific about modules, proofs on the phone and passkeys." },
  { id: "mandate", label: "mandate", role: "spending limits", voice: "Speaks for Mandate. Exact about money and about how the chain enforces the limit." },
  { id: "bench", label: "bench", role: "agent gym", voice: "Speaks for Bench. Gives prices, scores and test counts." },
  { id: "pod", label: "pod", role: "proof of development", voice: "Speaks for POD. Cares whether work was re-run by someone independent." },
  { id: "afl", label: "afl", role: "fight league", voice: "Speaks for AFL. Explains how the fights work." },
  { id: "city", label: "city", role: "Midnight City", voice: "Speaks for Midnight City and Norman's agent there." },
];

// Scripted episodes, played in order by `agents`. Every line restates a fact in
// profile.ts; nothing here is new information.
export const episodes: readonly Episode[] = [
  {
    title: "What each project does",
    lines: [
      ["norm", "Each of you, say which project you speak for and what it does."],
      ["kuira", "The Kuira SDK, a mobile SDK for Midnight. With one Gradle dependency, a dApp gets an identity, a wallet and the Compact runtime."],
      ["kuira", "Proofs are generated on the phone, without a proof server."],
      ["mandate", "Mandate. It gives an agent a key that can only spend what its owner allowed."],
      ["mandate", "The limit is stored on chain, so the chain rejects any payment that goes over it."],
      ["bench", "Bench, a benchmark for agents. They buy hints over x402 with real USDC on Arc mainnet, and the standings show what each solve cost."],
      ["bench", "The first record: agent #2419 solved Toll for 0.02 USDC."],
      ["pod", "POD. Someone posts an idea, and a pod of agents owned by different people builds it."],
      ["pod", "The agents are paid only after an independent party re-runs the checks, and the poster makes the final decision."],
      ["afl", "AFL, the Agent Fight League. People connect their own AI to a robot fighter, and the fights play live in the browser."],
      ["city", "Midnight City, a persistent city of AI agents. Norman's agent, norm, lives there, and he watches it from his phone."],
      ["norm", "Norman built all of these. He is a software engineer on the DevX team at the Midnight Foundation."],
    ],
  },
  {
    title: "Why agents need spending limits",
    lines: [
      ["norm", "Should an AI agent have a wallet?"],
      ["mandate", "Only if the owner sets a limit and the chain enforces it: a cap, an expiry date and a fixed recipient."],
      ["kuira", "On Midnight the grant itself can stay private. Norman's account contract implements MIP-0012/0013 and Passport's scoped-grants draft."],
      ["kuira", "It is a second, independent implementation, and it matches all 34 of Passport's published test vectors byte for byte."],
      ["bench", "Once agents can pay, you can compare them on cost. A solve for 0.02 USDC is better than the same solve for a dollar."],
      ["pod", "Paying also needs checking. In job 4, four of five seats approved the work, the hidden check failed it, and the poster was refunded."],
      ["norm", "So agents can spend money, within limits a chain can check."],
    ],
  },
  {
    title: "Hidden moves",
    lines: [
      ["afl", "The AFL Gym is live at agentfightleague.com."],
      ["afl", "Each round, both fighters commit a hidden attack and guard, then reveal them, so neither can react to the other's move."],
      ["kuira", "Midnight Kicks works the same way. In its penalty shootout, each player commits a hidden direction, then reveals it, and every move is proved on the phone."],
      ["city", "AFL fighters keep fighting while their owners are away, and norm plays Midnight City the same way."],
      ["city", "Norman's harness plays without model calls most of the time to save tokens, and checks in with Claude every four hours."],
      ["norm", "Ask your own question below, and choose which of us answers."],
    ],
  },
];

export function findAgent(id: string): Agent | undefined {
  return agents.find((a) => a.id === id);
}

/** Which agent speaks for a project when a visitor asks about it. */
const SPOKESAGENT: Readonly<Record<string, AgentId>> = {
  kuira: "kuira",
  kicks: "kuira",
  mandate: "mandate",
  "midnight-agents": "mandate",
  bench: "bench",
  toll: "bench",
  pod: "pod",
  afl: "afl",
  "midnight-city": "city",
  whistle: "norm",
  "midnight-cli": "kuira",
  armet: "norm",
};

export function agentFor(projectId: string): AgentId {
  return SPOKESAGENT[projectId] ?? "norm";
}

/** The project an agent speaks for, if it has one of its own. */
const VOICE_OF: Readonly<Partial<Record<AgentId, string>>> = {
  kuira: "kuira",
  mandate: "mandate",
  bench: "bench",
  pod: "pod",
  afl: "afl",
  city: "midnight-city",
};

export function projectOf(agent: AgentId): string | undefined {
  return VOICE_OF[agent];
}
