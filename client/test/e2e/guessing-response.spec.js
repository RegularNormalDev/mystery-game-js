// Evidence that the engine's guessing-response cases hold from the client side.
// Each case of prototype/deliverable3/interaction1/guessing-response is typed
// into the browser terminal as a respond command, and a screenshot of the
// result is attached to the report. The partition is the spec's: Global Item
// Set 1 to 8, Final Answer Set 1 2, the responder holds 3 4 5 and another
// player holds 6. The same file also holds the guessing-response flows that
// run the CLI as a process, so the module has one place in the report.
//
// Not reachable from a client: T12 (the partition is unchanged): no output can
// show a value after the call. The engine tests cover it. The responder is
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
      `${BASE} --guessed 3,4,7`,
      ["Matching items: 3 4", "Allowed responses: Show 3, Show 4"],
      "Skip",
    ),
    {
      id: "T6",
      title: "either matching item is accepted",
      runs: [
        {
          args: `${BASE} --guessed 3,4,7 --show 3`,
          expected: ["Response accepted: Show 3"],
        },
        {
          args: `${BASE} --guessed 3,4,7 --show 4`,
          expected: ["Response accepted: Show 4"],
        },
      ],
    },
    oneRun(
      "T7",
      "the order of the guess does not matter",
      `${BASE} --guessed 4,7,3`,
      [/Matching items: (3 4|4 3)/],
    ),
    oneRun("T8", "the smallest guess works", `${BASE} --guessed 5 --show 5`, [
      "Response accepted: Show 5",
    ]),
    oneRun("T9", "the largest guess works", `${BASE} --guessed 1,2,3,4,5,6,7`, [
      "Matching items: 3 4 5",
    ]),
    oneRun(
      "T10",
      "the Final Answer Set and other players' items do not match",
      `${BASE} --guessed 1,2,6`,
      ["Matching items: (none)"],
    ),
    oneRun(
      "T11",
      "the responder's own set is what matches, at position 2",
      `${BASE} --responder 2 --guessed 1,2,6`,
      ["Responder: player 2", "Matching items: 6"],
    ),
  ],
  "invalid input": [
    oneRun(
      "I1",
      "an empty guess",
      `${BASE} --guessed []`,
      ["Invalid guess: guess must not be empty"],
      NO_ACCEPTED,
    ),
    oneRun(
      "I2",
      "a duplicate item in the guess",
      `${BASE} --guessed 3,3`,
      ["Invalid guess: duplicate item"],
      NO_ACCEPTED,
    ),
    oneRun(
      "I3",
      "an item outside the Global Item Set",
      `${BASE} --guessed 3,99`,
      ["Invalid guess: item is not in the global set"],
      NO_ACCEPTED,
    ),
    oneRun(
      "I4",
      "a guess as large as the Global Item Set",
      `${BASE} --guessed 1,2,3,4,5,6,7,8`,
      ["Invalid guess: guess must be smaller than the global set"],
      NO_ACCEPTED,
    ),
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
      `${BASE} --responder 3 --guessed 1`,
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
    expect(countLines(stdout, /^Shown: /)).toBe(1);
  });

  const invalidScenarios = [
    [["--player-set", "3"], "not enough items to deal every player set"],
    [["--guess", "10"], "guess must be smaller than the global set"],
    [["--response", "outside", "--guess", "9"], "can be shown"],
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
    runCli(["play-guessing-response", "--seed", "7"], input);

  test("a refused response is asked again, then the item is shown", async () => {
    const { stdout } = await play("skip\n1\n");
    expect(stdout).toContain("Your Player Set: 8 1");
    expect(stdout).toContain("Invalid response: a matching item must be shown");
    expect(countLines(stdout, /^Shown: 1 by player 1$/)).toBe(1);
  });
});
