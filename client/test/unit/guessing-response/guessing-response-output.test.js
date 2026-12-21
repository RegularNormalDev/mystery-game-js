import assert from "node:assert/strict";
import { describe, test } from "node:test";

import {
  formatGuessingResponseReport,
  formatGuessingResponseResult,
} from "../../../src/guessing-response/guessing-response-output.js";
import { partition } from "../../support/round-sets.js";

const shown = {
  status: "Completed",
  reason: null,
  partition,
  outcome: { guess: [2], shownBy: 1, shownItem: 2 },
};
const nobodyShowed = {
  ...shown,
  outcome: { guess: [2], shownBy: null, shownItem: null },
};
const invalid = {
  status: "Invalid",
  reason: "guess must not be empty",
  partition: null,
  outcome: null,
};

describe("guessing response output", () => {
  test("a completed scenario shows the sets, the guess and who showed", () => {
    assert.deepEqual(formatGuessingResponseResult(shown), [
      "Status: Completed",
      "Final Answer Set: 7",
      "Player 1 set: 1 2",
      "Player 2 set: 3 4",
      "Remaining Item Set: 5 6",
      "Guess: 2",
      "Shown: 2 by player 1",
    ]);
  });

  test("a scenario where everyone skipped says nothing was shown", () => {
    const lines = formatGuessingResponseResult(nobodyShowed);
    assert.equal(lines.at(-1), "Shown: nothing, every player skipped");
  });

  test("an invalid scenario shows only its reason", () => {
    assert.deepEqual(formatGuessingResponseResult(invalid), [
      "Status: Invalid",
      "Reason: guess must not be empty",
    ]);
  });

  test("a scale report keeps invalid rows and dashes for no response", () => {
    const sizes = [
      {
        globalSize: 6,
        finalAnswerSetSize: 1,
        playerCount: 2,
        playerSetSize: 2,
      },
      {
        globalSize: 6,
        finalAnswerSetSize: 1,
        playerCount: 2,
        playerSetSize: 2,
      },
      {
        globalSize: 6,
        finalAnswerSetSize: 1,
        playerCount: 1,
        playerSetSize: 2,
      },
    ];
    const lines = formatGuessingResponseReport(sizes, [
      shown,
      nobodyShowed,
      invalid,
    ]);
    assert.equal(lines.length, 4);
    assert.match(
      lines[0],
      /^global\s+final answer set\s+players\s+player set\s+status\s+shown by\s+item\s+reason/,
    );
    assert.match(lines[1], /^6\s+1\s+2\s+2\s+Completed\s+1\s+2$/);
    assert.match(lines[2], /^6\s+1\s+2\s+2\s+Completed\s+-\s+-$/);
    assert.match(lines[3], /Invalid\s+-\s+-\s+guess must not be empty$/);
  });
});
