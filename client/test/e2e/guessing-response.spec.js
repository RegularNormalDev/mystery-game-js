// Evidence that the engine's guessing-response cases hold from the client side.
// Each case of prototype/deliverable3/interaction4/guessing-response is typed
// into the browser terminal as a respond command, and a screenshot of the
// result is attached to the report. The partition is the spec's: Global Item
// Set 1 to 8, Final Answer Set 1 2, the responder holds 3 4 5 and another
// player holds 6. The same file also holds the guessing-response flows that
// run the CLI as a process, so the module has one place in the report.
//
// Not reachable from a client: T12 (the partition is unchanged): no output can
// show a value after the call. The engine tests cover it. A1 to A8 and P2 are
// not reachable either: the engine does not export activeOrPassive,
// automaticMove or requiredActions, and the client has no command for
// startMainAction. The responder is
// player 1 unless --responder says otherwise, so T11 and P1 use it.
import { expect, test } from "@playwright/test";

import { countLines, runCli } from "./run-cli.js";
import { defineEvidence, oneRun } from "./evidence.js";

const BASE = "--global 8 --correct 1,2 --held 3,4,5 --others 6";
const NO_ACCEPTED = "Response accepted";
const scenario = (...args) => runCli(["scenario", "--seed", "7", ...args]);

/** @type {Record<string, import("./evidence.js").EvidenceCase[]>} */
const CASES = {
  results: [
    oneRun(
      "T1",
      "no match allows only Skip",
      `${BASE} --guessed 1,7`,
      ["Matching items: (none)", "Allowed responses: Skip"],
      "Show",
    ),
    oneRun(
      "T2",
      "Skip is accepted when nothing matches",
      `${BASE} --guessed 1,7 --skip`,
      ["Response accepted: Skip"],
    ),
    oneRun(
      "T3",
      "one match allows only that item",
      `${BASE} --guessed 1,4`,
      ["Matching items: 4", "Allowed responses: Show 4"],
      "Skip",
    ),
    oneRun(
      "T4",
      "the single matching item is accepted",
      `${BASE} --guessed 1,4 --show 4`,
      ["Response accepted: Show 4"],
    ),
    oneRun(
      "T5",
      "several matches allow each of them, not Skip",
      `${BASE} --guessed 3,4`,
      ["Matching items: 3 4", "Allowed responses: Show 3, Show 4"],
      "Skip",
    ),
    {
      id: "T6",
      title: "either matching item is accepted",
      runs: [
        {
          args: `${BASE} --guessed 3,4 --show 3`,
          expected: ["Response accepted: Show 3"],
        },
        {
          args: `${BASE} --guessed 3,4 --show 4`,
          expected: ["Response accepted: Show 4"],
        },
      ],
    },
    oneRun(
      "T7",
      "the order of the guess does not matter",
      `${BASE} --guessed 4,3`,
      [/Matching items: (3 4|4 3)/],
    ),
    oneRun(
      "T10",
      "the Final Answer Set and other players' items do not match",
      `${BASE} --guessed 1,6`,
      ["Matching items: (none)"],
    ),
    oneRun(
      "T11",
      "the responder's own set is what matches, at position 2",
      `${BASE} --responder 2 --guessed 1,6`,
      ["Responder: player 2", "Matching items: 6"],
    ),
  ],
  "invalid input": [
    oneRun(
      "I5",
      "Skip when one item matches",
      `${BASE} --guessed 1,4 --skip`,
      ["Invalid response: a matching item must be shown"],
      NO_ACCEPTED,
    ),
    oneRun(
      "I6",
      "Skip when several items match",
      `${BASE} --guessed 3,4 --skip`,
      ["Invalid response: a matching item must be shown"],
      NO_ACCEPTED,
    ),
    oneRun(
      "I7",
      "Show when nothing matches",
      `${BASE} --guessed 1,7 --show 7`,
      ["Invalid response: no matching item: the response must be Skip"],
      NO_ACCEPTED,
    ),
    oneRun(
      "I8",
      "Show an item held but not guessed",
      `${BASE} --guessed 1,4 --show 3`,
      ["Invalid response: only a matching item can be shown"],
      NO_ACCEPTED,
    ),
    oneRun(
      "I9",
      "Show an item guessed but not held",
      `${BASE} --guessed 1,4 --show 1`,
      ["Invalid response: only a matching item can be shown"],
      NO_ACCEPTED,
    ),
  ],

  "precondition failures": [
    oneRun(
      "P1",
      "a responder without a Player Set",
      `${BASE} --responder 3 --guessed 1,7`,
      ["Precondition failed: the responder has no Player Set"],
      NO_ACCEPTED,
    ),
  ],
};

defineEvidence("guessing-response", "respond", CASES);

test.describe("guessing-response: scenario", () => {
  const guessing = (...args) =>
    scenario("--flow", "guessing-response", ...args);

  test("a valid response completes the round", async () => {
    const { stdout, code } = await guessing();
    expect(code).toBe(0);
    expect(stdout).toContain("Status: Completed");
    expect(countLines(stdout, /^Player \d set: /)).toBe(4);
    expect(countLines(stdout, /^Final Answer Set: /)).toBe(1);
    expect(countLines(stdout, /^Shown: /)).toBe(1);
  });

  const invalidScenarios = [
    [["--player-set", "3"], "not enough items for every set"],
    [["--final-answer-set", "0"], "final answer set must not be empty"],
    [["--response", "outside"], "the response must be Skip"],
  ];
  for (const [args, reason] of invalidScenarios) {
    test(`${args.join(" ")} is invalid: ${reason}`, async () => {
      const { stdout } = await guessing(...args);
      expect(stdout).toContain("Status: Invalid");
      expect(stdout).toContain(reason);
    });
  }
});

test.describe("guessing-response: play", () => {
  const play = (input) =>
    runCli(["play-guessing-response", "--seed", "4"], input);

  test("a refused response is asked again, then the item is shown", async () => {
    const { stdout } = await play("skip\n3\n");
    expect(stdout).toContain("Your Player Set: 3");
    expect(stdout).toContain("Invalid response: a matching item must be shown");
    expect(countLines(stdout, /^Shown: 3 by player 2$/)).toBe(1);
  });
});

test.describe("guessing-response: hidden item", () => {
  test("what another player shows is not told to the client", async () => {
    const { stdout } = await runCli(
      ["play-guessing-response", "--seed", "1"],
      "skip\n",
    );
    expect(stdout).toContain("Player 3 shows an item");
    expect(stdout).toContain("Shown: a hidden item by player 3");
  });
});
