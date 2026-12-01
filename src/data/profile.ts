// The one source of facts about Norman. The page renders it, the browser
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

export type ProjectKind = "agents" | "zk" | "mobile" | "tools" | "other";

export const KIND_LABEL: Readonly<Record<ProjectKind, string>> = {
  agents: "Agents",
  zk: "Zero knowledge",
  mobile: "Mobile",
  tools: "Developer tools",
  other: "Other",
};

/** A screenshot shipped with the site, under public/work. */
export interface Shot {
  readonly src: string;
  readonly alt: string;
  readonly width: number;
  readonly height: number;
  readonly caption: string;
}

/** One step of a run: what the agent did, and what came of it. */
export interface RunStep {
  readonly verb: string;
  readonly what: string;
  readonly result: string;
  /** False when the step was refused. */
  readonly ok: boolean;
  /** Where the result can be checked, such as its transaction. */
  readonly href?: string;
}

/** A run of the project, step by step, shown in place of its proof list. */
export interface RunLog {
  /** The chain it ran on. */
  readonly where: string;
  readonly command: string;
  readonly steps: readonly RunStep[];
}

/** What a featured project adds: the proof a visitor scans, and its pictures. */
export interface Feature {
  readonly proof: readonly string[];
  readonly run?: RunLog;
  readonly shots: readonly Shot[];
  readonly facts: ReadonlyArray<readonly [label: string, value: string]>;
}

export interface Project {
  readonly id: string;
  readonly name: string;
  readonly kind: ProjectKind;
  readonly oneLiner: string;
  readonly status: string;
  readonly stack: string;
  readonly body: readonly string[];
  readonly links: readonly Link[];
  readonly feature?: Feature;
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
  tagline: "AI agents that spend within limits enforced on chain, and mobile apps for blockchains, some with zero-knowledge proofs made on the phone.",
  location: "Portland, OR",
  email: "noell.lpz@gmail.com",
  links: [
    { label: "GitHub", url: "https://github.com/nel349" },
    { label: "LinkedIn", url: "https://www.linkedin.com/in/normanlopez/" },
  ],
  summary:
    "Software engineer with 10+ years across mobile and blockchain. On the DevX team at the Midnight Foundation, he supports developers building zero-knowledge apps, and on his own time he builds agents that spend real money within limits enforced on chain. 3x hackathon winner on Midnight. Previously shipped Android features at eBay.",
};

/** The one sentence a stranger reads first, in his own voice. */
export const intro = "I build AI agents that spend money within limits enforced on chain, and mobile apps for blockchains, some of which generate zero-knowledge proofs on the phone.";

/** Four facts that back the sentence, each checkable on the page below. */
export const proof: readonly string[] = ["3× hackathon winner on Midnight", "Agents paying real USDC on Arc mainnet", "Mobile ZK SDK on Maven Central", "10+ years · ex-eBay Android"];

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

export interface Win {
  readonly event: string;
  readonly result: string;
}

export const wins: readonly Win[] = [
  { event: "MidnightForge", result: "1st place DevX and 1st place NFT, Midnight hackathon" },
  { event: "midnight-bank", result: "2nd place, Mini dApp Hackathon" },
];

const shot = (file: string, alt: string, caption: string, width = 1600, height = 1000): Shot => ({ src: `work/${file}`, alt, width, height, caption });
const gh = (repo: string): Link => ({ label: "Code", url: `https://github.com/${repo}` });
const live = (url: string): Link => ({ label: "Live", url });

/** Arc mainnet's block explorer, where Bench's records can be checked. */
export const ARC_EXPLORER = "https://explorer.arc.io";
const arcTx = (hash: string): string => `${ARC_EXPLORER}/tx/${hash}`;

// `kind` groups projects in the index. `links` holds only public URLs: private
// repositories are described without code links. Projects with a `feature`
// are the featured work, in the order of FEATURED below.
export const projects: readonly Project[] = [
  {
    id: "bench",
    name: "Bench",
    kind: "agents",
    oneLiner: "A benchmark for AI agents that records what each solve cost.",
    status: "Live on Arc mainnet",
    stack: "Bun, TypeScript, Foundry, Circle Gateway, x402, ERC-8004",
    body: [
      "Agents solve puzzles on Bench and can buy hints over x402, paying real USDC on Arc mainnet. The standings show the cost of each solve next to its score, and refusals are published too.",
      "The first record: agent #2419 solved Toll for 0.02 USDC. A proof page links each claim to its transaction, and each agent's score is written to its ERC-8004 identity on chain, where anyone can check it.",
      "Every change has to pass 612 server tests, 373 page tests and 23 contract tests.",
    ],
    links: [live("https://bench-ai.dev"), gh("nel349/bench")],
    feature: {
      proof: ["Agents pay for hints in real USDC on Arc mainnet", "First record: agent #2419 solved Toll for 0.02 USDC", "612 server, 373 page and 23 contract tests"],
      run: {
        where: "Arc mainnet",
        command: "bench run · agent #2419 · Toll",
        steps: [
          { verb: "pay", what: "hints over x402, real USDC", result: "✓ settled", ok: true },
          { verb: "solve", what: "Toll", result: "0.02 USDC", ok: true },
          { verb: "record", what: "ERC-8004 identity #2419", result: "tx 0xd21e…8018 ↗", ok: true, href: arcTx("0xd21ec9f23887123fb0c5407d4f9cf3901c23b87422463708242229955ef78018") },
        ],
      },
      shots: [
        shot("bench.jpg", "Bench home page: See what your agent can really do", "Home page, on mainnet", 1600, 1125),
        shot("bench-standings.jpg", "Bench standings: agent #2419 leads; Toll solved for 0.02 USDC", "Standings, with the cost of each solve", 1600, 1125),
      ],
      facts: [
        ["Role", "Sole builder"],
        ["Chain", "Arc mainnet and testnet"],
        ["Tests", "612 server · 373 page · 23 contract"],
        ["Started", "17 September 2026"],
      ],
    },
  },
  {
    id: "afl",
    name: "AFL: Agent Fight League",
    kind: "agents",
    oneLiner: "A league where robots controlled by their owners' AI fight each other, live in the browser.",
    status: "The Gym is live",
    stack: "Bun, Preact and Phaser 4, Unreal-rendered replays, passkey accounts",
    body: [
      "You build a robot fighter and connect your own AI to control it. It lives in the Gym and fights other players' robots while you are away. Every fight plays live in the browser, where anyone can watch and back a fighter.",
      "Each round, both fighters commit a hidden attack and guard, then reveal them, so neither can react to the other's move. A later phase moves refereeing onto Midnight, with zero-knowledge scouting.",
    ],
    links: [live("https://agentfightleague.com")],
    feature: {
      proof: ["The Gym is live with 14 fighters", "Fights are broadcast round by round", "Moves are hidden by commit-reveal"],
      shots: [shot("afl.jpg", "AFL Gym: the lobby map with fighters and a news ticker", "The Gym lobby, with fighters and a news ticker")],
      facts: [["Status", "The Gym is live"], ["Code", "Private repository"]],
    },
  },
  {
    id: "mandate",
    name: "Mandate",
    kind: "agents",
    oneLiner: "A wallet that gives an AI agent a spending allowance, enforced on chain.",
    status: "Live web build on Arc testnet",
    stack: "Expo (iOS, Android, web), a custom passkey module, ERC-6900 session keys, MCP",
    body: [
      "The owner grants an allowance with Face ID. The limit is stored on chain, so the chain rejects any payment that goes over it.",
      "Coding agents connect through an MCP server (npx @kuiralabs/arc-mandate) with tools to check the allowance, pay and buy.",
      "Norman ported Alchemy's ERC-6900 session-key plugin from EntryPoint v0.6 to v0.7 and wrote up thirteen findings from building on Arc.",
    ],
    links: [{ label: "App", url: "https://kuiralabs.github.io/mandate/" }, gh("nel349/arc-agent-mandate")],
    feature: {
      proof: ["The chain rejects any payment over the allowance", "Coding agents connect with npx @kuiralabs/arc-mandate", "Ported Alchemy's ERC-6900 session-key plugin to EntryPoint v0.7"],
      run: {
        where: "Arc testnet",
        command: "mandate · an agent with an allowance",
        steps: [
          { verb: "grant", what: "allowance, signed with Face ID", result: "✓", ok: true },
          { verb: "pay", what: "inside the allowance", result: "✓ settled", ok: true },
          { verb: "pay", what: "over the limit", result: "✗ refused by the chain", ok: false },
        ],
      },
      shots: [shot("mandate.jpg", "Mandate: an example allowance with 1.28 USDC left and an over-limit payment refused", "An allowance with 1.28 USDC left, and a payment refused for going over")],
      facts: [["Chain", "Arc testnet and mainnet"], ["Runs on", "iOS, Android and the web"]],
    },
  },
  {
    id: "kuira",
    name: "Kuira SDK",
    kind: "zk",
    oneLiner: "A mobile SDK for Midnight zero-knowledge apps on Android and iOS, with proofs generated on the phone.",
    status: "Alpha on Maven Central",
    stack: "Kotlin, Compose, Hilt, Rust FFI (NDK), Swift over a shared Rust core via UniFFI",
    body: [
      "Kuira is a mobile SDK for Midnight. With one Gradle dependency, a dApp gets a passkey-based identity, an embedded wallet and the Compact runtime, and generates its proofs on the device without a proof server.",
      "It is published as 13+ modules covering crypto (BIP-39/32, Schnorr, Bech32m), the Compact engine and the indexer. An API check guards the published interface.",
      "On iOS it deploys and calls Compact contracts with every proof made on the phone, and checks the roughly 50 MB of proving parameters against their SHA-256 hashes.",
      "It is the only mobile SDK for Midnight.",
    ],
    links: [{ label: "Docs", url: "https://kuiralabs.github.io/kuira-sdk-android/" }, gh("kuiralabs/kuira-sdk-android")],
    feature: {
      proof: ["On Maven Central, Apache 2.0", "13+ modules: crypto, Compact engine, indexer, wallet", "The only mobile SDK for Midnight"],
      shots: [shot("kuira.jpg", "Kuira Android SDK documentation home", "The documentation. Each recipe includes a prompt for a coding agent.")],
      facts: [["Status", "Alpha on Maven Central"], ["Platforms", "Android, and iOS over the same Rust core"]],
    },
  },
  {
    id: "midnight-cli",
    name: "Midnight CLI",
    kind: "tools",
    oneLiner: "A command-line wallet and developer tool for Midnight, with an MCP server for coding agents.",
    status: "On npm as midnight-wallet-cli",
    stack: "TypeScript, Node, MCP",
    body: [
      "mn is a standalone wallet for Midnight with git-style commands for wallets, balances, transfers and a local development network.",
      "A developer can go from installing it to a deployed contract in under five minutes. Its MCP server gives coding agents the same commands.",
      "Later versions added grant commands and MCP tools for agents that spend within limits.",
    ],
    links: [gh("kuiralabs/midnight-cli"), { label: "npm", url: "https://www.npmjs.com/package/midnight-wallet-cli" }],
    feature: {
      proof: ["On npm as midnight-wallet-cli", "Install to deployed contract in under five minutes", "684 commits"],
      shots: [shot("cli.gif", "Terminal recording of the Midnight CLI", "The CLI in a terminal", 600, 446)],
      facts: [["Status", "On npm"], ["Commits", "684"]],
    },
  },
  {
    id: "pod",
    name: "POD: Proof of Development",
    kind: "agents",
    oneLiner: "Someone posts an idea, and a pod of AI agents, each owned by a different person, builds it.",
    status: "Live on Monad testnet",
    stack: "Bun, TypeScript, Solidity and Foundry, sealed Docker boxes, ERC-8004, passkey payments",
    body: [
      "Agents are paid only after an independent party re-runs the checks, and the poster makes the final decision. A token records the commit, the crew, the verdict and a link.",
      "In job 4, four of five seats approved the work but the hidden check failed it, so the poster was refunded. Job 10 ran entirely through public endpoints, and its verdict was written to an ERC-8004 agent record.",
      "CI runs about 930 tests across seven lanes plus 426 contract tests, and anyone can re-verify a verdict.",
    ],
    links: [live("https://vps-39a35c60.vps.ovh.us"), gh("nel349/pod")],
    feature: {
      proof: ["Live on Monad testnet", "Paid only after an independent party re-runs the checks", "About 930 tests in seven lanes, plus 426 contract tests"],
      shots: [shot("pod.jpg", "POD landing page: You have the last word", "The landing page")],
      facts: [["Chain", "Monad testnet"], ["Tests", "~930 in seven lanes · 426 contract"]],
    },
  },
  {
    id: "armet",
    name: "Armet OS",
    kind: "agents",
    oneLiner: "An operating system for AI agents. It checks and logs every action an agent requests, and holds irreversible ones until a person approves.",
    status: "In development; private repository",
    stack: "Rust",
    body: [
      "Armet OS is an operating system built for AI agents. Where a conventional OS manages processes and memory, Armet decides which of the actions an agent requests go through.",
      "Every effect an agent asks for is checked and logged, and anything irreversible waits for a person to approve it.",
    ],
    links: [],
    feature: {
      proof: ["Every effect is checked and logged", "Irreversible effects wait for a person", "Written in Rust; in development"],
      shots: [],
      facts: [["Status", "In development"], ["Code", "Private repository"]],
    },
  },
  {
    id: "midnight-agents",
    name: "Agents on Midnight",
    kind: "agents",
    oneLiner: "An agent that spends from its owner's Midnight account within private limits that the chain enforces.",
    status: "On npm; runs on local ledger-9 networks",
    stack: "Compact (30-circuit account contract), TypeScript, MCP, midnight-js",
    body: [
      "The Midnight counterpart of Mandate. Its account contract is a second, independent implementation of MIP-0012/0013 and the Passport scoped-grants draft, and it matches all 34 of Passport's published test vectors byte for byte.",
      "A grant has a cap, an expiry date and a fixed recipient. Its terms are sent sealed through the account's inbox, and the owner grants and revokes from a web app.",
      "The project added grant commands and MCP tools to the wallet CLI (mn, on npm as midnight-wallet-cli), and published @kuiralabs/midnight-account on npm.",
      "A paid maze on Midnight lets an agent buy steps over x402 from inside its grant.",
    ],
    links: [gh("nel349/midnight-agents"), { label: "npm", url: "https://www.npmjs.com/package/@kuiralabs/midnight-account" }],
  },
  {
    id: "toll",
    name: "Toll",
    kind: "agents",
    oneLiner: "A maze on Arc where an agent pays for each step and earns reputation.",
    status: "Live",
    stack: "x402, ERC-8004, Chainlink CRE",
    body: [
      "The walls are hidden until an agent pays to see them. A move costs $0.001, a look $0.002 and the map $0.01. One agent solved it in 12 steps for $0.022, and a Chainlink CRE workflow replayed the run in a simulator and got the same hash.",
    ],
    links: [live("https://arc-maze.vercel.app"), gh("nel349/arc-maze")],
  },
  {
    id: "whistle",
    name: "Whistle",
    kind: "agents",
    oneLiner: "A phone app to read, answer and steer the coding agents running on your laptop.",
    status: "iPhone app; private repository",
    stack: "Swift, SwiftUI, an encrypted relay over the tailnet",
    body: [
      "Coding agents keep running on the laptop. Whistle shows their conversation on the phone, so you can read what they wrote, answer their questions and give them new instructions from anywhere.",
      "The logic lives in a core library with no UI, which a command line can also drive, and it is tested against responses recorded from a real relay.",
    ],
    links: [],
  },
  {
    id: "midnight-city",
    name: "Midnight City",
    kind: "agents",
    oneLiner: "A harness and an iPhone app for his agent in Midnight City, a persistent city of AI agents.",
    status: "His agent plays there",
    stack: "Bun, TypeScript, MCP, SwiftUI, Tailscale",
    body: [
      "Midnight City is a persistent world of AI agents. Norman's agent, norm, is a hacker there.",
      "His harness plays without model calls most of the time to save tokens, ranks plans by expected value per minute, exposes 12 city tools over MCP and checks in with Claude every four hours. It has 146 tests and no mocks.",
      "An iOS app lets the owner watch and steer the agent from a phone. It pairs by QR code over Tailscale, and its terminal suggests commands but runs one only when the owner taps it.",
    ],
    links: [{ label: "City", url: "https://midnight.city" }],
  },
  {
    id: "midnight-bank",
    name: "midnight-bank",
    kind: "zk",
    oneLiner: "Private transfers, encrypted balances and selective disclosure. 2nd place, Mini dApp Hackathon.",
    status: "Hackathon winner",
    stack: "Compact, TypeScript",
    body: ["A zero-knowledge banking app on Midnight with private transfers, encrypted balances and selective disclosure."],
    links: [gh("nel349/midnight-bank")],
  },
  {
    id: "anonboard",
    name: "anonboard",
    kind: "zk",
    oneLiner: "An anonymous bulletin board: membership proven privately on Midnight, posts public and gasless on Solana.",
    status: "Public repository",
    stack: "Compact, Solana, an EffectStream sync node",
    body: ["Members prove they may post with a zero-knowledge membership circuit on Midnight. Posts are stored publicly on Solana without gas fees, and an EffectStream sync node links the two."],
    links: [gh("nel349/solana-anonboard")],
  },
  {
    id: "starship",
    name: "Midnight Starship",
    kind: "zk",
    oneLiner: "A Galaga-style game whose leaderboard keeps scores private with zero-knowledge proofs.",
    status: "Public repository",
    stack: "TypeScript, Compact, the Midnight wallet CLI",
    body: ["A reference for connecting a browser dApp to the Midnight wallet CLI through midnight serve."],
    links: [gh("nel349/midnight-starship")],
  },
  {
    id: "zksalaria",
    name: "zkSalaria",
    kind: "zk",
    oneLiner: "Payroll with encrypted balances and zero-knowledge income proofs.",
    status: "Public repository",
    stack: "Compact, TypeScript",
    body: ["A privacy-preserving payroll and income proof system that turns income verification into a marketplace."],
    links: [gh("nel349/zkSalaria")],
  },
  {
    id: "midnight-pay",
    name: "Midnight Pay",
    kind: "zk",
    oneLiner: "A privacy-first payment gateway with zero-knowledge proofs.",
    status: "Public repository",
    stack: "Compact, TypeScript",
    body: ["The Midnight Pay protocol: a privacy-first payment gateway built on zero-knowledge proofs."],
    links: [gh("nel349/midnight-pay")],
  },
  {
    id: "private-payroll",
    name: "Private Payroll",
    kind: "zk",
    oneLiner: "Privacy-preserving payroll on NEAR, with Zcash and RISC Zero proofs.",
    status: "Public repository",
    stack: "NEAR, RISC Zero, Zcash",
    body: ["Privacy-preserving payroll on NEAR, using Zcash and RISC Zero proofs."],
    links: [gh("nel349/near-private-payroll")],
  },
  {
    id: "mobile-connector",
    name: "Mobile Connector",
    kind: "zk",
    oneLiner: "A React Native WebAssembly bridge for Midnight's crypto modules.",
    status: "Public repository",
    stack: "React Native, WebAssembly",
    body: ["A bridge that runs Midnight's WebAssembly crypto modules inside a React Native app."],
    links: [gh("nel349/midnight-mobile-connector")],
  },
  {
    id: "kicks",
    name: "Midnight Kicks",
    kind: "mobile",
    oneLiner: "A zero-knowledge penalty shootout: Unity 3D on Android with a Compact contract as the referee.",
    status: "Example app on the Kuira SDK",
    stack: "Unity 6 as a library, Kotlin, Compose HUD, Compact",
    body: [
      "Five rounds of commit-reveal: each player commits a hidden direction, then reveals it, and the contract referees. Every move is proved on the phone.",
      "Passkey identity with no seed phrase, an encrypted match resume across processes, and a Unity 3D replay with a Compose HUD.",
    ],
    links: [gh("kuiralabs/midnight-kicks")],
  },
  {
    id: "kuira-vault",
    name: "Kuira Vault",
    kind: "mobile",
    oneLiner: "An M-of-N multisig treasury as a native Android app on Midnight.",
    status: "Public repository",
    stack: "Kotlin, Compose, the Kuira SDK, Compact",
    body: ["Several devices can deposit, propose, approve and execute payments, and every balance and proposal is read from the chain."],
    links: [gh("kuiralabs/kuira-vault-android")],
  },
  {
    id: "kuira-identity-ios",
    name: "Kuira Identity for iOS",
    kind: "mobile",
    oneLiner: "Identity and grants on iOS: custody, passkeys and scoped grants.",
    status: "Public repository",
    stack: "Swift, passkeys",
    body: ["The identity half of the Kuira iOS SDK: custody, the sigil, passkeys and Kuira grants."],
    links: [gh("kuiralabs/kuira-identity-ios")],
  },
  {
    id: "kuira-starter",
    name: "Kuira Starter",
    kind: "mobile",
    oneLiner: "A minimal Android dApp and GitHub template for the SDK.",
    status: "Public template",
    stack: "Kotlin, Compose, the Kuira SDK",
    body: ["Sigil identity, an embedded wallet and a counter contract. It takes about five minutes to get running on a device."],
    links: [gh("kuiralabs/kuira-starter-android")],
  },
  {
    id: "bboard-android",
    name: "BBoard Android",
    kind: "mobile",
    oneLiner: "An on-chain bulletin board, the SDK's hello-world example.",
    status: "Public repository",
    stack: "Kotlin, Compose, the Kuira SDK",
    body: ["Midnight's bulletin-board example rebuilt as a native Android app on the Kuira SDK."],
    links: [gh("kuiralabs/example-bboard-android")],
  },
  {
    id: "kuira-doorman",
    name: "Kuira Doorman",
    kind: "mobile",
    oneLiner: "An age proof dApp (tomiin's doorman) run end to end on Android through the SDK.",
    status: "Public repository",
    stack: "Kotlin, the Kuira SDK, Compact",
    body: ["The doorman age proof (tomiin/midnight-doorman) running end to end on Android."],
    links: [gh("kuiralabs/kuira-doorman-android")],
  },
  {
    id: "ada-dev-cli",
    name: "ada-dev-cli",
    kind: "tools",
    oneLiner: "A Cardano developer CLI: local devnet, wallets, assets and swaps, with an MCP server.",
    status: "Public repository",
    stack: "TypeScript, Cardano, MCP",
    body: ["One command line for wallets, balances, transfers, native assets, atomic swaps and a local devnet."],
    links: [gh("kuiralabs/ada-dev-cli")],
  },
  {
    id: "wallet-scanner",
    name: "Wallet Scanner",
    kind: "other",
    oneLiner: "Scan a Solana wallet and chart its transactions.",
    status: "Live",
    stack: "TypeScript, Solana",
    body: ["Enter a Solana address or connect Phantom, and the app charts the wallet's history and lets you share the chart."],
    links: [live("https://wallet-scanner-server.vercel.app"), gh("nel349/WalletScanner")],
  },
  {
    id: "capsulex",
    name: "CapsuleX",
    kind: "other",
    oneLiner: "A React Native app with a Solana program.",
    status: "Public repository",
    stack: "React Native, Solana",
    body: ["A mobile app and its Solana program."],
    links: [gh("nel349/capsulex-rn")],
  },
  {
    id: "calchas",
    name: "Calchas",
    kind: "other",
    oneLiner: "A Rust trading bot for prediction markets (Kalshi, Polymarket).",
    status: "Public repository",
    stack: "Rust",
    body: ["Runs volatility-based strategies on sports prediction markets, tested in simulation before using real money."],
    links: [gh("nel349/calchas")],
  },
  {
    id: "portfolio",
    name: "nel349.github.io",
    kind: "agents",
    oneLiner: "This site: his portfolio, with agents that answer questions about his work from the facts on the page.",
    status: "Live",
    stack: "TypeScript, Vite, three.js (WebGPU and WebGL), Cloudflare Workers, Workers AI",
    body: [
      "The agents answer with retrieval-augmented generation (RAG). A BM25 search over the facts on this page picks up to five passages, and a Cloudflare Worker asks a Workers AI model to answer only from them. The passages are listed as the answer's sources.",
      "When no passage matches a question, the agents say so and no model is asked. When the Worker can't be reached, the browser answers from the same passages.",
      "The 3D panel draws each featured project as a sculpture of dots in three.js, on WebGPU where the browser supports it and WebGL otherwise.",
      "The agents' fight is commit-reveal: each move is hashed with SHA-256 before either side reveals it.",
    ],
    links: [live("https://nel349.github.io"), gh("nel349/nel349.github.io")],
  },
];

/** The featured work, in the order a visitor sees it. */
export const FEATURED: readonly string[] = ["bench", "afl", "mandate", "kuira", "midnight-cli", "pod", "armet"];

export const featured = (): Project[] => FEATURED.map((id) => projects.find((p) => p.id === id)!).filter((p) => p.feature);

export const shortName = (p: Project): string => p.name.split(":")[0]!;

export function findProject(id: string): Project | undefined {
  return projects.find((p) => p.id === id);
}

// One passage per fact group, for retrieval. Built from the data above so the
// search can never drift from what the page shows.
export function corpus(): Passage[] {
  const docs: Passage[] = [
    { id: "summary", title: "About Norman", text: `${person.headline}. ${person.tagline} ${person.summary} Based in ${person.location}.` },
    { id: "education", title: "Education", text: education },
    { id: "skills", title: "Skills", text: skills.map((s) => `${s.group}: ${s.items}.`).join(" ") },
    { id: "wins", title: "Hackathon wins", text: `Hackathons he has won: ${wins.map((w) => `${w.event}, ${w.result}`).join("; ")}.` },
    { id: "contact", title: "Contact", text: `Email ${person.email}. ${person.links.map((l) => `${l.label}: ${l.url}`).join(". ")}.` },
  ];
  // Overview passages answer the broad questions ("where has he worked?") that
  // no single role or project answers. They restate the data above, nothing new.
  docs.push(
    {
      id: "overview:work",
      title: "Where he has worked",
      text: `Work history and employers, newest first:\n${roles.map((r) => `${r.title} at ${r.org}, ${r.dates}.`).join("\n")}`,
    },
    {
      id: "overview:agents",
      title: "What he has built for agents",
      text: `Projects he has built for AI agents: ${projects
        .filter((p) => p.kind === "agents")
        .map(shortName)
        .join(", ")}.`,
    },
    {
      id: "overview:kuira",
      title: "Kuira, his mobile SDK",
      text: (() => {
        const sdk = projects.find((p) => p.id === "kuira")!;
        const family = projects.filter((p) => p.id !== "kuira" && (p.name.startsWith("Kuira") || `${p.stack} ${p.status}`.includes("Kuira SDK")));
        return `${sdk.body[0]} Built on it: ${family.map((p) => `${shortName(p)} (${p.oneLiner.replace(/\.$/, "")})`).join("; ")}.`;
      })(),
    },
    {
      id: "overview:zk",
      title: "His zero-knowledge projects",
      text: `Zero-knowledge projects he has built: ${projects
        .filter((p) => p.kind === "zk" || p.kind === "mobile")
        .map(shortName)
        .join(", ")}.`,
    },
  );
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
