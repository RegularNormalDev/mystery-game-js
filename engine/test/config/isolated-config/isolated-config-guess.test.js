// Guess flow, cases C, CI, R5 and R6:
// prototype/deliverable3/interaction4/config/isolated-config
import assert from "node:assert/strict";
import { describe, test } from "node:test";

import { Hidden } from "../../../src/action/guess/guess.js";
import {
  Flow,
  runGuessScale,
  runScenario,
} from "../../../src/config/isolated-config/isolated-config.js";
import { ScenarioStatus } from "../../../src/config/scenario-status.js";
import {
  invalidSizes,
  sizes,
  smallest,
  smallestGameExpected,
  smallestGameOutcomes,
} from "../../support/guess-scenarios.js";
import { skip } from "../../support/player-sets.js";
import {
  LowestRandomSource,
  SeededRandomSource,
} from "../../support/random-sources.js";

const { Completed, Invalid } = ScenarioStatus;

// The client is position 1 and holds 3 4.
function scenario(guess, overrides) {
  const config = {
    flow: Flow.Guess,
    ...sizes,
    clientGuessFor: () => guess,
    ...overrides,
  };
  const { randomInteger } = new LowestRandomSource();
  return runScenario(config, randomInteger);
}

const finalAnswerItems = (partition) => partition.subsets[0].items;

function assertNothingShown(result) {
  assert.equal(result.status, Completed);
  assert.equal(result.winnerPosition, null);
  assert.equal(result.outcome.shownBy, null);
  assert.deepEqual(result.outcome.skippedBy, [2, 3]);
}

describe("results", () => {
  test("C1 position 2 shows and only the client sees the item", () => {
    const { outcome, seenBy } = scenario([5, 7]);
    assert.equal(outcome.shownBy, 2);
    assert.equal(seenBy[0].shownItem, 5);
    assert.equal(seenBy[2].shownItem, Hidden);
  });

  test("C2 position 3 shows after position 2 skips", () => {
    const { outcome, seenBy } = scenario([7, 9]);
    assert.equal(outcome.shownBy, 3);
    assert.deepEqual(outcome.skippedBy, [2]);
    assert.equal(seenBy[0].shownItem, 7);
    assert.equal(seenBy[1].shownItem, Hidden);
  });

  test("C3 guessing the Final Answer Set wins nothing", () => {
    assertNothingShown(scenario([1, 2]));
  });

  test("C4 the client's own items are skipped by all", () => {
    assertNothingShown(scenario([3, 4]));
  });

  test("C5 in the smallest game only position 2 is asked", () => {
    const outcomes = smallestGameOutcomes(
      (item) => scenario([item], smallest).outcome,
    );
    assert.deepEqual(outcomes, smallestGameExpected);
  });

  test("C6 the settings of another flow are ignored", () => {
    const overrides = { clientResponseFor: () => skip };
    assert.deepEqual(scenario([5, 7], overrides), scenario([5, 7]));
  });

  test("the client aims with a copy of every set", () => {
    const clientGuessFor = (partition) => {
      const guess = [...finalAnswerItems(partition)];
      partition.subsets.length = 0;
      return guess;
    };
    const result = scenario(null, { clientGuessFor });
    assert.equal(result.partition.subsets.length, 4);
    assertNothingShown(result);
  });
});

function assertInvalid(result, reason) {
  assert.equal(result.status, Invalid);
  assert.equal(result.reason, reason);
  assert.equal(result.outcome, null);
}

describe("invalid input", () => {
  test("CI1 both guess flows share the size checks", () => {
    for (const [, overrides, reason] of invalidSizes) {
      assertInvalid(scenario([5, 7], overrides), reason);
    }
  });

  const badGuesses = [
    ["CI2 an empty guess", [], "guess must not be empty"],
    ["CI3 a duplicate item", [5, 5], "duplicate item"],
    ["CI4 an unknown item", [5, 99], "item is not in the global item set"],
    ["CI5 too few items", [5], "size differs from the Final Answer Set"],
  ];

  for (const [name, guess, reason] of badGuesses) {
    test(name, () => {
      assertInvalid(scenario(guess), reason);
    });
  }

  test("unexpected errors are not reported as invalid scenarios", () => {
    const clientGuessFor = () => {
      throw new TypeError("broken client");
    };
    assert.throws(() => scenario(null, { clientGuessFor }), TypeError);
  });
});

function scale() {
  const { randomInteger } = new SeededRandomSource();
  const aim = (partition) => finalAnswerItems(partition);
  return runGuessScale([6, 2], [1], [2], [1, 4], aim, randomInteger);
}

describe("scale runs", () => {
  test("R5 every combination has a row and everyone skips", () => {
    const rows = scale();
    const tooFew = "global item set must have at least 3 items";
    assert.deepEqual(
      rows.map((row) => row.reason),
      [null, "not enough items for every set", tooFew, tooFew],
    );
    assert.equal(rows[0].outcome.shownBy, null);
  });

  test("R6 the same random source values give the same report", () => {
    assert.deepEqual(scale(), scale());
  });
});
