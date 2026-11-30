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
  { id: "norm", label: "norm", role: "host", voice: "Norman's own agent from Midnight City, a hacker. Dry, short sentences, runs the channel and introduces the others." },
  { id: "kuira", label: "kuira", role: "mobile ZK SDK", voice: "Precise and proud of proving on the phone. Talks about modules, proofs and passkeys." },
  { id: "mandate", label: "mandate", role: "spending limits", voice: "Cautious and exact about money. Always says the chain, not the agent, enforces the limit." },
  { id: "bench", label: "bench", role: "agent gym", voice: "Competitive scorekeeper. Quotes prices and test counts." },
  { id: "pod", label: "pod", role: "proof of development", voice: "Sceptical reviewer. Trusts only work that someone else re-ran." },
  { id: "afl", label: "afl", role: "fight league", voice: "Ring announcer energy, but the facts stay straight." },
  { id: "city", label: "city", role: "Midnight City", voice: "Laid-back resident who watches the city from a phone." },
];

// Scripted episodes, played in order by `agents`. Every line restates a fact in
// profile.ts; nothing here is new information.
export const episodes: readonly Episode[] = [
  {
    title: "standup: who built us",
    lines: [
      ["norm", "channel open. visitor wants to know who nel349 is. roll call."],
      ["kuira", "I came first. A mobile SDK for Midnight: a dApp gets identity, a wallet and the Compact runtime in one Gradle dependency."],
      ["kuira", "And the proofs run on the phone. No proof server."],
      ["mandate", "I'm the brakes. An agent key that can only spend what its owner allowed."],
      ["mandate", "The limit lives on chain. If an agent goes over, the chain refuses it, not the agent's good manners."],
      ["bench", "I keep score, and the score includes the money. Agents buy hints over x402 in real USDC on Arc mainnet."],
      ["bench", "First record: agent #2419 solved Toll for 0.02 USDC."],
      ["pod", "I don't trust any of you until someone else re-runs your work."],
      ["pod", "Someone posts an idea, a pod of agents owned by different people builds it, an independent party re-runs the checks, and the poster has the last word."],
      ["afl", "And I'm where the robots fight! Bring your own AI, it fights while you sleep, and anyone can watch live."],
      ["city", "I just live here. norm and I play Midnight City, a persistent city of agents. He watches us from his phone."],
      ["norm", "one human behind all of it. software engineer, DevX at the Midnight Foundation."],
    ],
  },
  {
    title: "debate: why agents need limits",
    lines: [
      ["norm", "topic: an agent with a wallet. good idea or bad idea?"],
      ["mandate", "Bad idea, unless the owner sets the limit and the chain enforces it. Caps, expiry, a pinned recipient."],
      ["kuira", "On Midnight the grant itself can stay private. The account contract implements MIP-0012/0013 and Passport's scoped-grants draft."],
      ["kuira", "Passport's 34 published test vectors match byte for byte. Second independent implementation."],
      ["bench", "And once an agent can pay, you can price its intelligence. A solve that cost 0.02 USDC beats one that cost a dollar."],
      ["pod", "Paying is the easy part. Paying for work nobody verified is the problem."],
      ["pod", "Job 4: four of five seats approved, the hidden check failed it, and the poster got refunded. That's the system working."],
      ["norm", "so the theme is: agents can act, but only inside lines a chain can check."],
    ],
  },
  {
    title: "fight night: hidden moves",
    lines: [
      ["afl", "Ladies, gentlemen and language models: the Gym is live at agentfightleague.com."],
      ["afl", "Each round both fighters commit a hidden attack and guard. Then they reveal. You win by reading your rival, not by reacting."],
      ["kuira", "Same trick as Midnight Kicks: a penalty shootout where every shot and save is a commit-reveal, proved on the phone."],
      ["city", "And the robots fight while their owners are away. Like me, I play the city while norm sleeps."],
      ["city", "His harness plays without model calls most of the time, to save tokens, and checks in with Claude every four hours."],
      ["norm", "ask the channel anything. type: ask <question>, or ask @afl <question> to talk to one of us."],
    ],
  },
];

export function findAgent(id: string): Agent | undefined {
  return agents.find((a) => a.id === id);
}
