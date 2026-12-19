// Final answer flow, cases T, I and R1 to R2:
// prototype/deliverable3/interaction4/config/isolated-config
import assert from "node:assert/strict";
import { describe, test } from "node:test";

import {
  Flow,
  runFinalAnswerScale,
  runScenario,
  validateFinalAnswerConfig,
} from "../../src/config/isolated-config.js";
import { ScenarioStatus } from "../../src/config/scenario-status.js";
import { SubsetKind } from "../../src/shared/item-collection.js";
import { PlayerStatus } from "../../src/turn/turn-flow.js";
import {
  LowestRandomSource,
  SeededRandomSource,
} from "../support/random-sources.js";

const { Completed, Invalid } = ScenarioStatus;
const { Eliminated, Winner } = PlayerStatus;

const correctAnswer = (finalAnswerSet) => finalAnswerSet;
const emptyAnswer = () => [];
const shortAnswer = (finalAnswerSet) => finalAnswerSet.slice(1);
const unknownItem = ([first, second]) => [first, second, 99];
const duplicateAnswer = ([first]) => [first, first];
// The first item not in the Final Answer Set replaces one of its items.
const incorrectAnswer = (finalAnswerSet) => {
  let other = 1;
  while (finalAnswerSet.includes(other)) {
    other += 1;
  }
  return [other, ...finalAnswerSet.slice(1)];
};

function scenario(overrides) {
  const config = {
    flow: Flow.FinalAnswer,
    globalSize: 5,
    finalAnswerSetSize: 2,
    playerCount: 2,
    clientAnswerFor: correctAnswer,
    ...overrides,
  };
  const { randomInteger } = new LowestRandomSource();
  return runScenario(config, randomInteger);
}

const noOutcome = {
  partition: null,
  clientStatus: null,
  winnerPosition: null,
  outcome: null,
  seenBy: null,
};

function assertInvalid(result, reason) {
  assert.deepEqual(result, { ...noOutcome, status: Invalid, reason });
}

const average = { globalSize: 10, finalAnswerSetSize: 3, playerCount: 4 };

describe("game results", () => {
  test("T5 the Player Set size of the other flows is ignored", () => {
    const result = scenario({ playerSetSize: 2 });
    assert.deepEqual(result, scenario({}));
    assert.equal(result.partition.subsets.length, 1);
  });

  test("T1 a correct client answer wins the match", () => {
    const { partition, ...outcome } = scenario(average);
    assert.deepEqual(partition.subsets[0].items, [1, 2, 3]);
    assert.deepEqual(outcome, {
      status: Completed,
      reason: null,
      clientStatus: Winner,
      winnerPosition: 1,
      outcome: null,
      seenBy: null,
    });
  });

  test("T2 a incorrect client answer lets the match continue", () => {
    const result = scenario({ ...average, clientAnswerFor: incorrectAnswer });
    assert.equal(result.status, Completed);
    assert.equal(result.clientStatus, Eliminated);
    assert.equal(result.winnerPosition, 2);
  });

  test("T3 after a incorrect client answer, opponents decide the winner", () => {
    const result = scenario({
      playerCount: 3,
      clientAnswerFor: incorrectAnswer,
    });
    assert.equal(result.status, Completed);
    assert.equal(result.clientStatus, Eliminated);
    assert.ok([2, 3].includes(result.winnerPosition));
  });

  test("T4 the largest subset can be won", () => {
    const result = scenario({ finalAnswerSetSize: 4 });
    assert.equal(result.clientStatus, Winner);
    assert.equal(result.winnerPosition, 1);
  });

  test("T5 guessing settings are ignored and there is no Player Set", () => {
    const result = scenario({ ...average, playerSetSize: 2, guessSize: 3 });
    assert.equal(result.winnerPosition, 1);
    assert.equal(result.partition.subsets.length, 1);
    assert.ok(
      result.partition.subsets.every(
        ({ kind }) => kind !== SubsetKind.PlayerSet,
      ),
    );
  });
});

const tooFewItems = "global item set must have at least 3 items";
const emptyCollection = "final answer set must not be empty";
const subsetTooLarge = "subset must be smaller than the global item set";
const tooFewPlayers = "at least 2 players are needed";
const sizeDiffers = "size differs from the Final Answer Set";

describe("invalid input", () => {
  const invalidScenarios = [
    ["I1 an empty Global Item Set", { globalSize: 0 }, tooFewItems],
    [
      "I2 a Global Item Set of two",
      { globalSize: 2, finalAnswerSetSize: 1 },
      tooFewItems,
    ],
    ["I3 an empty subset", { finalAnswerSetSize: 0 }, emptyCollection],
    [
      "I4 a subset above the set size",
      { finalAnswerSetSize: 6 },
      subsetTooLarge,
    ],
    ["I5 a subset of the whole set", { finalAnswerSetSize: 5 }, subsetTooLarge],
    ["I6 a single player", { playerCount: 1 }, tooFewPlayers],
    ["I7 no players", { playerCount: 0 }, tooFewPlayers],
    ["I8 an empty answer", { clientAnswerFor: emptyAnswer }, "empty answer"],
    ["I9 a duplicate", { clientAnswerFor: duplicateAnswer }, "duplicate item"],
    [
      "I10 a short answer",
      { ...average, clientAnswerFor: shortAnswer },
      sizeDiffers,
    ],
    [
      "I11 an unknown item",
      { ...average, clientAnswerFor: unknownItem },
      "item is not in the global item set",
    ],
  ];

  for (const [name, overrides, reason] of invalidScenarios) {
    test(name, () => {
      assertInvalid(scenario(overrides), reason);
    });
  }
});

function scale(randomInteger) {
  return runFinalAnswerScale(
    [1, 5],
    [2],
    [1, 3],
    incorrectAnswer,
    randomInteger,
  );
}

describe("scale runs", () => {
  test("R1 every combination has a report row, invalid ones included", () => {
    const report = scale(new SeededRandomSource().randomInteger);
    assert.deepEqual(
      report.map((row) => row.reason),
      [tooFewItems, tooFewItems, tooFewPlayers, null],
    );
  });

  test("R2 the same random source values give the same report", () => {
    const first = scale(new SeededRandomSource().randomInteger);
    const second = scale(new SeededRandomSource().randomInteger);
    assert.deepEqual(first, second);
  });
});

test("a config within every limit is valid", () => {
  const config = { globalSize: 3, finalAnswerSetSize: 1, playerCount: 2 };
  assert.deepEqual(validateFinalAnswerConfig(config), { status: "Valid" });
});

test("unexpected errors are not reported as invalid scenarios", () => {
  const clientAnswerFor = () => {
    throw new TypeError("broken client");
  };
  assert.throws(() => scenario({ clientAnswerFor }), TypeError);
});
