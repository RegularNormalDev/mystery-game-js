import assert from "node:assert/strict";
import { describe, test } from "node:test";

import {
  formatSets,
  formatShown,
} from "../../../../src/shared/round/guess-round.js";
import { partition } from "../../../support/round-sets.js";

describe("results of a round with a guess", () => {
  test("the sets are listed, then the Remaining Item Set", () => {
    assert.deepEqual(formatSets(partition), [
      "Final Answer Set: 7",
      "Player 1 set: 1 2",
      "Player 2 set: 3 4",
      "Remaining Item Set: 5 6",
    ]);
  });

  test("an empty Remaining Item Set is named, not left blank", () => {
    const lines = formatSets({ ...partition, remainingItemSet: [] });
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
});
