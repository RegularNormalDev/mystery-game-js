import assert from "node:assert/strict";
import { describe, test } from "node:test";

import { GuessAction, Hidden } from "mystery-game-engine";

import { formatTurn } from "../../../src/match/match-output.js";

const turn = (outcome) => ({
  action: { kind: GuessAction, actorPosition: 2 },
  move: [1, 4],
  outcome,
});

describe("a finished turn", () => {
  test("keeps another player's shown item hidden", () => {
    const outcome = { skippedBy: [3], shownBy: 4, shownItem: Hidden };
    assert.equal(
      formatTurn(turn(outcome)),
      "Player 2 guesses 1 4: player 3 skips, player 4 shows an item",
    );
  });

  test("says when everyone skipped", () => {
    const outcome = { skippedBy: [3, 1], shownBy: null, shownItem: null };
    assert.equal(
      formatTurn(turn(outcome)),
      "Player 2 guesses 1 4: player 3 skips, player 1 skips",
    );
  });
});
