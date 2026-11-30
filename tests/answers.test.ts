// The questions visitors actually ask, and the passage that must come first.
// A wrong answer on the site should fail here first.

import { describe, expect, test } from "bun:test";
import { corpus } from "../src/data/profile";
import { buildIndex, search } from "../src/retrieval";

const index = buildIndex(corpus());

const CASES: ReadonlyArray<readonly [question: string, expected: readonly string[]]> = [
  // The four suggested questions on the site.
  ["What has he built for agents?", ["overview:agents"]],
  ["How do his agents stay inside a budget?", ["project:mandate", "project:midnight-agents"]],
  ["What is Kuira?", ["project:kuira", "overview:kuira"]], // the SDK, or the family built on it
  ["Tell me about the Kuira SDK", ["project:kuira", "overview:kuira"]],
  ["Is Whistle an app?", ["project:whistle"]],
  ["What hackathons has he won?", ["wins"]],
  ["What is Armet OS?", ["project:armet"]],
  ["What is the Midnight CLI?", ["project:midnight-cli"]],
  ["Where has he worked?", ["overview:work"]],
  // Other ways of asking.
  ["What companies has he worked for?", ["overview:work"]],
  ["Tell me about his jobs", ["overview:work"]],
  ["What did he do at eBay?", ["role:ebay-android", "role:ebay-test"]],
  ["What did he do at Nike?", ["role:nike"]],
  ["What did he study?", ["education"]],
  ["Where did he go to school?", ["education"]],
  ["How can I contact him?", ["contact"]],
  ["What's his email?", ["contact"]],
  ["What languages does he know?", ["skills"]],
  ["What zero knowledge work has he done?", ["overview:zk", "role:midnight-devx"]], // his DevX job is zero-knowledge work too
  ["Tell me about AFL", ["project:afl"]],
  ["What is POD?", ["project:pod"]],
  ["Is Bench live?", ["project:bench"]],
  ["What is the penalty shootout?", ["project:kicks"]],
  ["What is Midnight City?", ["project:midnight-city"]],
  ["What does he do at the Midnight Foundation?", ["role:midnight-devx"]],
];

describe("the right passage answers each question", () => {
  for (const [question, expected] of CASES) {
    test(question, () => {
      const top = search(index, question, 1)[0]?.doc.id;
      expect(expected).toContain(top ?? "(nothing)");
    });
  }
});
