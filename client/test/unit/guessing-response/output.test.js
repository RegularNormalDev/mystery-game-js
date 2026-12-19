import assert from "node:assert/strict";
import { describe, test } from "node:test";

import {
  formatGuessingResponseReport,
  formatGuessingResponseResult,
  formatPlayerSets,
  formatShown,
} from "../../../src/guessing-response/output.js";

const partition = {
  subsets: [
    { ownerPosition: 1, items: [1, 2] },
    { ownerPosition: 2, items: [3, 4] },
  ],
  remainingItemSet: [5, 6],
};
const shown = {
  status: "Completed",
  reason: null,
  partition,
  guess: [2, 3],
  shownBy: 1,
  shownItem: 2,
};
const nobodyShowed = { ...shown, shownBy: null, shownItem: null };
const invalid = {
  status: "Invalid",
  reason: "guess must not be empty",
  partition: null,
  guess: null,
  shownBy: null,
  shownItem: null,
};

describe("guessing response output", () => {
  test("the Player Sets are listed by owner, then the Remaining Item Set", () => {
    assert.deepEqual(formatPlayerSets(partition), [
      "Player 1 set: 1 2",
      "Player 2 set: 3 4",
      "Remaining Item Set: 5 6",
    ]);
  });

  test("an empty Remaining Item Set is named, not left blank", () => {
    const lines = formatPlayerSets({ ...partition, remainingItemSet: [] });
    assert.equal(lines.at(-1), "Remaining Item Set: (none)");
  });

  test("a shown item names the item and the player", () => {
    assert.equal(formatShown(2, 7), "Shown: 7 by player 2");
  });

  test("when every player skipped, nothing is shown", () => {
    assert.equal(
      formatShown(null, null),
      "Shown: nothing, every player skipped",
    );
  });

  test("a completed scenario shows the sets, the guess and who showed", () => {
    assert.deepEqual(formatGuessingResponseResult(shown), [
      "Status: Completed",
      "Player 1 set: 1 2",
      "Player 2 set: 3 4",
      "Remaining Item Set: 5 6",
      "Guess: 2 3",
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
      { globalSize: 6, playerCount: 2, playerSetSize: 2, guessSize: 2 },
      { globalSize: 6, playerCount: 2, playerSetSize: 2, guessSize: 2 },
      { globalSize: 6, playerCount: 1, playerSetSize: 2, guessSize: 2 },
    ];
    const lines = formatGuessingResponseReport(sizes, [
      shown,
      nobodyShowed,
      invalid,
    ]);
    assert.equal(lines.length, 4);
    assert.match(
      lines[0],
      /^global\s+players\s+player set\s+guess\s+status\s+shown by\s+item\s+reason/,
    );
    assert.match(lines[1], /^6\s+2\s+2\s+2\s+Completed\s+1\s+2$/);
    assert.match(lines[2], /^6\s+2\s+2\s+2\s+Completed\s+-\s+-$/);
    assert.match(lines[3], /Invalid\s+-\s+-\s+guess must not be empty$/);
  });
});
