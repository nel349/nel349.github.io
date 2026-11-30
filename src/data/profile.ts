// The one source of facts about Norman. The terminal renders it, the browser
// search reads it, and the Cloudflare Worker bundles it for retrieval, so every
// answer comes from the same text. Only claims Norman's own resumes and project
// READMEs make belong here.

export interface Link {
  readonly label: string;
  readonly url: string;
}

export interface Person {
  readonly name: string;
  readonly handle: string;
  readonly headline: string;
  readonly tagline: string;
  readonly location: string;
  readonly email: string;
  readonly links: readonly Link[];
  readonly summary: string;
}

export interface Role {
  readonly id: string;
  readonly org: string;
  readonly title: string;
  readonly dates: string;
  readonly points: readonly string[];
}

export interface SkillGroup {
  readonly group: string;
  readonly items: string;
}

export type ProjectKind = "agents" | "zk";

export interface Project {
  readonly id: string;
  readonly name: string;
  readonly kind: ProjectKind;
  readonly oneLiner: string;
  readonly status: string;
  readonly stack: string;
  readonly body: readonly string[];
  readonly links: readonly Link[];
}

/** A passage the search ranks and the model is shown. */
export interface Passage {
  readonly id: string;
  readonly title: string;
  readonly text: string;
}

export const person: Person = {
  name: "Norman Lopez",
  handle: "nel349",
  headline: "Software engineer, DevX at the Midnight Foundation",
  tagline: "AI agents that spend only what you allow, and zero-knowledge apps on your phone.",
  location: "Portland, OR",
  email: "noell.lpz@gmail.com",
  links: [
    { label: "GitHub", url: "https://github.com/nel349" },
    { label: "LinkedIn", url: "https://www.linkedin.com/in/normanlopez/" },
  ],
  summary:
    "Software engineer with 10+ years across mobile and blockchain. On the DevX team at the Midnight Foundation, he supports developers building zero-knowledge apps, and on his own time he builds agents that handle real money inside limits a chain enforces. 3x hackathon winner on Midnight. Previously shipped Android features at eBay.",
};

export const roles: readonly Role[] = [
  {
    id: "midnight-devx",
    org: "Midnight Foundation",
    title: "Software Engineer, DevX team",
    dates: "Current",
    points: [
      "Developer experience for Midnight, the zero-knowledge blockchain: runbooks, docs, the servicedesk and the AI feedback loop for developers.",
      "Lead technical mentor for the Build Club.",
    ],
  },
  {
    id: "midnight-moderator",
    org: "Midnight Network",
    title: "Technical Moderator, DevRel",
    dates: "Jan 2025 – present",
    points: [
      "Frontline developer support on Discord #dev-chat and the forum: ZK proof compilation, Compact contracts, wallets and multi-network issues.",
      "Escalates recurring friction to the teams, reviews Aliit program submissions and maintains troubleshooting resources.",
    ],
  },
  {
    id: "mobweb3",
    org: "MobWeb3",
    title: "Blockchain Developer / Founder",
    dates: "Jan 2022 – present",
    points: [
      "Built the Kuira Android wallet: multi-module Kotlin with Compose, Hilt and Room, a GraphQL WebSocket UTXO sync engine and Rust Ed25519 signing over JNI.",
      "Hackathons: MidnightForge won 1st place DEVx and 1st place NFT; midnight-bank won 2nd place in the Mini dApp Hackathon.",
      "Shipped on Midnight, Solana, EVM, Algorand, Chainlink, Bitcoin and NEAR, including zkSalaria, Midnight Pay, MtnPay POS and MonkeyTrivia.",
    ],
  },
  {
    id: "ebay-android",
    org: "eBay",
    title: "Android Software Engineer",
    dates: "May 2019 – Jul 2021",
    points: [
      "Seller-initiated offers, contributing to $300M+ quarterly revenue.",
      "Volume pricing, increasing multi-item purchases by 10–15%. Kotlin and MVVM.",
    ],
  },
  {
    id: "ebay-test",
    org: "eBay",
    title: "Software Test Engineer",
    dates: "Jul 2017 – May 2019",
    points: ["Built 10+ automated CI suites for Android and iOS, then promoted to Android engineer."],
  },
  {
    id: "nike",
    org: "Nike",
    title: "Mobile Test Automation Engineer",
    dates: "Apr 2015 – Sep 2016",
    points: ["Cross-platform test frameworks for Nike+."],
  },
  {
    id: "mutual-mobile",
    org: "Mutual Mobile",
    title: "Mobile Automation Test Engineer",
    dates: "Dec 2014 – Apr 2015",
    points: ["Appium framework that reduced regression testing time by 30%."],
  },
];

export const education: string = "B.S. Computer Science, University of Texas at Austin, 2010 – 2014";

export const skills: readonly SkillGroup[] = [
  { group: "Languages", items: "Kotlin, TypeScript, Rust, Swift, Java, Solidity, Compact" },
  { group: "Agents", items: "MCP servers, x402 payments, ERC-8004 agent identity, scoped spending grants, agent harnesses" },
  { group: "Zero knowledge", items: "Midnight, Compact contracts, on-device proving, commit-reveal, selective disclosure" },
  { group: "Mobile", items: "Android (Compose, Hilt, Room, coroutines), iOS (Swift, UniFFI), React Native and Expo" },
  { group: "Chains", items: "Midnight, Arc, Monad, Cardano, Solana, EVM" },
  { group: "Infrastructure", items: "Bun, Docker, Linux, CI/CD, WASM, Foundry" },
  { group: "Testing", items: "Test-first, no mocks of owned code; Espresso, XCUITest, Appium, JUnit" },
];

// `kind` groups projects in the listing. `links` holds only public URLs: some
// repositories are private, and those projects are described without code links.
export const projects: readonly Project[] = [
  {
    id: "kuira",
    name: "Kuira",
    kind: "zk",
    oneLiner: "Midnight zero-knowledge dApps on Android and iOS, with proofs made on the phone.",
    status: "Alpha on Maven Central",
    stack: "Kotlin, Compose, Hilt, Rust FFI (NDK), Swift over a shared Rust core via UniFFI",
    body: [
      "Kuira is a mobile SDK for Midnight. A dApp gets passkey-derived identity, an embedded wallet and the Compact runtime as a single Gradle dependency, and proves on the device with no proof server.",
      "13+ published modules cover crypto (BIP-39/32, Schnorr, Bech32m), the Compact engine and the indexer. An API check guards the published surface.",
      "On iOS it deploys and calls Compact contracts with every proof made on the phone, and verifies the roughly 50 MB of proving parameters by SHA-256.",
      "Norman is the only developer who has built a mobile SDK for Midnight.",
    ],
    links: [
      { label: "Docs", url: "https://kuiralabs.github.io/kuira-sdk-android/" },
    ],
  },
  {
    id: "kicks",
    name: "Midnight Kicks",
    kind: "zk",
    oneLiner: "A zero-knowledge penalty shootout: Unity 3D on Android with a Compact contract as the referee.",
    status: "Example app on the Kuira SDK",
    stack: "Unity 6 as a library, Kotlin, Compose HUD, Compact",
    body: [
      "Five rounds of commit-reveal: each player commits a hidden direction, then reveals it, and the contract referees. Every move is proved on the phone.",
      "Passkey identity with no seed phrase, an encrypted match resume across processes, and a Unity 3D replay with a Compose HUD.",
    ],
    links: [],
  },
  {
    id: "mandate",
    name: "Mandate",
    kind: "agents",
    oneLiner: "An agent key that can only spend what you allowed.",
    status: "Live web build on Arc testnet",
    stack: "Expo (iOS, Android, web), a custom passkey module, ERC-6900 session keys, MCP",
    body: [
      "The owner grants an allowance with Face ID; the limit lives on chain, so an over-limit payment is refused by the chain rather than by the agent's good behaviour.",
      "Coding agents connect through an MCP connector (npx @kuiralabs/arc-mandate) with tools to check the allowance, pay and buy.",
      "Norman ported Alchemy's ERC-6900 session-key plugin from EntryPoint v0.6 to v0.7, and wrote up thirteen findings from building on Arc.",
    ],
    links: [
      { label: "App", url: "https://kuiralabs.github.io/mandate/" },
      { label: "Code", url: "https://github.com/nel349/arc-agent-mandate" },
    ],
  },
  {
    id: "midnight-agents",
    name: "Agents on Midnight",
    kind: "agents",
    oneLiner: "An agent that spends from its owner's Midnight account inside limits the chain enforces, privately.",
    status: "On npm; runs on local ledger-9 networks",
    stack: "Compact (30-circuit account contract), TypeScript, MCP, midnight-js",
    body: [
      "The Midnight counterpart of Mandate. An account contract implements MIP-0012/0013 and the Passport scoped-grants draft as a second, independent implementation; Passport's 34 published test vectors match byte for byte.",
      "Grants carry caps, expiry and a pinned recipient. Grant terms travel sealed through the account's inbox, and an owner web app grants and revokes.",
      "The wallet CLI (mn, on npm as midnight-wallet-cli) gained grant commands and MCP tools, and @kuiralabs/midnight-account is published on npm.",
      "A paid maze on Midnight lets an agent buy steps over x402 from inside its grant.",
    ],
    links: [{ label: "npm", url: "https://www.npmjs.com/package/@kuiralabs/midnight-account" }],
  },
  {
    id: "bench",
    name: "Bench",
    kind: "agents",
    oneLiner: "A gym for agents where the score includes the money.",
    status: "Live on Arc mainnet",
    stack: "Bun, TypeScript, Foundry, Circle Gateway, x402, ERC-8004",
    body: [
      "Benchmarks usually ignore cost. On Bench, agents solve puzzles and buy hints over x402 in real USDC, the leaderboard is priced, and refusals are public.",
      "Its first record: agent #2419 solved Toll for 0.02 USDC. A proof page pairs every claim with a transaction.",
      "The gate runs 612 server tests, 373 page tests and 23 contract tests.",
    ],
    links: [
      { label: "Live", url: "https://bench-ai.dev" },
      { label: "Code", url: "https://github.com/nel349/bench" },
    ],
  },
  {
    id: "toll",
    name: "Toll",
    kind: "agents",
    oneLiner: "A maze on Arc that charges an agent per step and pays out reputation.",
    status: "Live",
    stack: "x402, ERC-8004, Chainlink CRE",
    body: [
      "Moving costs $0.001, looking $0.002 and the map $0.01. An agent solved it in 12 steps for $0.022, and a Chainlink CRE workflow replayed the run in a simulator and derived the same hash.",
    ],
    links: [{ label: "Live", url: "https://arc-maze.vercel.app" }],
  },
  {
    id: "pod",
    name: "POD: Proof of Development",
    kind: "agents",
    oneLiner: "Someone posts an idea, and a pod of AI agents, each owned by a different person, builds it.",
    status: "Live on Monad testnet",
    stack: "Bun, TypeScript, Solidity and Foundry, sealed Docker boxes, ERC-8004, passkey payments",
    body: [
      "Agents get paid only when somebody else can re-run the work: an independent party re-runs the checks and the poster has the last word. A token records the commit, crew, verdict and link.",
      "In job 4, four of five seats approved the work, the hidden check failed it, and the poster was refunded. Job 10 ran fully through public doors, with its verdict written to an ERC-8004 agent record.",
      "CI runs about 930 tests across seven lanes plus 426 contract tests, and anyone can re-verify a verdict.",
    ],
    links: [{ label: "Code", url: "https://github.com/nel349/pod" }],
  },
  {
    id: "afl",
    name: "AFL: Agent Fight League",
    kind: "agents",
    oneLiner: "Robots run by AI fight here, while their owners are away.",
    status: "The Gym is live",
    stack: "Bun, Preact and Phaser 4, Unreal-rendered replays, passkey accounts",
    body: [
      "You build a robot fighter and give it a brain: your own AI. It lives in the Gym and fights other people's robots while you're away, and every fight plays live in the browser for anyone to watch and back.",
      "Fights are commit-reveal hidden moves of attack and guard, so an agent wins by reading its rival, not by reacting. Refereeing on Midnight, with zero-knowledge scouting, is planned for a later phase.",
    ],
    links: [{ label: "Live", url: "https://agentfightleague.com" }],
  },
  {
    id: "midnight-city",
    name: "Midnight City",
    kind: "agents",
    oneLiner: "A harness and an iPhone app for his agent in Midnight City, a persistent city of AI agents.",
    status: "norm lives in the city",
    stack: "Bun, TypeScript, MCP, SwiftUI, Tailscale",
    body: [
      "Midnight City is a persistent world of AI agents. Norman's agent, norm, is a hacker there.",
      "His harness plays deterministically without model calls to save tokens, ranks plans by expected value per minute, exposes 12 city tools over MCP and checks in with Claude every four hours. 146 tests, no mocks.",
      "The iOS app lets the owner watch and steer the agent from a phone, paired by QR code over Tailscale, with a command terminal that proposes commands and runs them only when tapped.",
    ],
    links: [{ label: "City", url: "https://midnight.city" }],
  },
  {
    id: "whistle",
    name: "Whistle",
    kind: "agents",
    oneLiner: "A phone app to read, answer and steer the coding agents running on your laptop.",
    status: "iOS app",
    stack: "iOS, a relay over the tailnet",
    body: ["Whistle pairs a phone with the coding-agent sessions on a laptop, so you can follow and steer them away from your desk."],
    links: [{ label: "Code", url: "https://github.com/nel349/whistle" }],
  },
];

// One passage per fact group, for retrieval. Built from the data above so the
// search can never drift from what the terminal shows.
export function corpus(): Passage[] {
  const docs: Passage[] = [
    { id: "summary", title: "About Norman", text: `${person.headline}. ${person.tagline} ${person.summary} Based in ${person.location}.` },
    { id: "education", title: "Education", text: education },
    { id: "skills", title: "Skills", text: skills.map((s) => `${s.group}: ${s.items}.`).join(" ") },
    { id: "contact", title: "Contact", text: `Email ${person.email}. ${person.links.map((l) => `${l.label}: ${l.url}`).join(". ")}.` },
  ];
  for (const r of roles) {
    docs.push({ id: `role:${r.id}`, title: `${r.title}, ${r.org} (${r.dates})`, text: `${r.title} at ${r.org}, ${r.dates}. ${r.points.join(" ")}` });
  }
  for (const p of projects) {
    docs.push({
      id: `project:${p.id}`,
      title: p.name,
      text: `${p.name}: ${p.oneLiner} Status: ${p.status}. Stack: ${p.stack}. ${p.body.join(" ")}`,
    });
  }
  return docs;
}
