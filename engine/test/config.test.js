// Cases S1-S3, E1-E11 and R1-R2: prototype/deliverable1/interaction4/config
import assert from "node:assert/strict";
import { test } from "node:test";

import {
  ScenarioStatus,
  buildGlobalItemSet,
  runScale,
  runScenario,
  validateConfig,
} from "../src/config.js";
import { PlayerStatus } from "../src/turn-flow.js";

const { Completed, Invalid } = ScenarioStatus;
const { Eliminated, Winner } = PlayerStatus;

// With the lowest values, the correct collection is the first items of the set
// and every opponent answers it correctly.
class LowestRandomSource {
  randomInteger = (low) => low;
}

// Seeded (Park-Miller): two instances give the same picks.
class SeededRandomSource {
  #state = 7;

  randomInteger = (low, high) => {
    this.#state = (this.#state * 48271) % 2147483647;
    return low + (this.#state % (high - low + 1));
  };
}

const correctAnswer = (correctCollection) => correctCollection;
const emptyAnswer = () => [];
const shortAnswer = (correctCollection) => correctCollection.slice(1);
const duplicateAnswer = ([first]) => [first, first];
// 0 is never in a global set, so one correct item is always missing.
const wrongAnswer = ([, ...rest]) => [0, ...rest];

function scenario(overrides) {
  const config = {
    globalSize: 5,
    subsetSize: 2,
    playerCount: 2,
    clientAnswerFor: correctAnswer,
    ...overrides,
  };
  const { randomInteger } = new LowestRandomSource();
  return runScenario(config, randomInteger);
}

function assertInvalid(result, reason) {
  assert.deepEqual(result, {
    status: Invalid,
    reason,
    clientStatus: null,
    winnerPosition: null,
  });
}

const average = { globalSize: 10, subsetSize: 3, playerCount: 4 };

test("S1 a correct client answer wins the match", () => {
  assert.deepEqual(scenario(average), {
    status: Completed,
    reason: null,
    clientStatus: Winner,
    winnerPosition: 1,
  });
});

test("S2 a wrong client answer lets the match continue", () => {
  const result = scenario({ ...average, clientAnswerFor: wrongAnswer });
  assert.equal(result.clientStatus, Eliminated);
  assert.equal(result.winnerPosition, 2);
});

test("S3 a short client answer makes the scenario invalid", () => {
  const result = scenario({ ...average, clientAnswerFor: shortAnswer });
  assertInvalid(result, "size differs from the correct collection");
});

const invalidConfigs = [
  ["E1 an empty global set", { globalSize: 0 }, "global set"],
  [
    "E2 a global set of one item",
    { globalSize: 1, subsetSize: 1 },
    "global set",
  ],
  ["E3 an empty subset", { subsetSize: 0 }, "empty"],
  ["E4 a subset above the set size", { subsetSize: 6 }, "smaller"],
  ["E5 a subset of the whole set", { subsetSize: 5 }, "smaller"],
  ["E6 a single player", { playerCount: 1 }, "players"],
  ["E10 no players", { playerCount: 0 }, "players"],
];

const configReasons = {
  "global set": "global set must have at least 2 items",
  empty: "correct collection must not be empty",
  smaller: "subset must be smaller than the global set",
  players: "at least 2 players are needed",
};

for (const [name, overrides, rule] of invalidConfigs) {
  test(name, () => {
    assertInvalid(scenario(overrides), configReasons[rule]);
  });
}

test("E7 an empty client answer is reported", () => {
  const result = scenario({ clientAnswerFor: emptyAnswer });
  assertInvalid(result, "empty answer");
});

test("E8 after a wrong client answer, opponents decide the winner", () => {
  const result = scenario({ playerCount: 3, clientAnswerFor: wrongAnswer });
  assert.equal(result.status, Completed);
  assert.equal(result.clientStatus, Eliminated);
  assert.ok([2, 3, null].includes(result.winnerPosition));
});

test("E9 a client answer with a duplicate is reported", () => {
  const result = scenario({ clientAnswerFor: duplicateAnswer });
  assertInvalid(result, "duplicate item");
});

test("E11 the largest subset is valid", () => {
  const result = scenario({ subsetSize: 4 });
  assert.equal(result.status, Completed);
  assert.equal(result.clientStatus, Winner);
});

function scale(randomInteger) {
  return runScale([1, 5], [2], [1, 3], wrongAnswer, randomInteger);
}

test("R1 every combination has a report row, invalid ones included", () => {
  const report = scale(new SeededRandomSource().randomInteger);
  assert.deepEqual(
    report.map((row) => row.reason),
    [
      configReasons["global set"],
      configReasons["global set"],
      configReasons.players,
      null,
    ],
  );
});

test("R2 the same random source values give the same report", () => {
  const first = scale(new SeededRandomSource().randomInteger);
  const second = scale(new SeededRandomSource().randomInteger);
  assert.deepEqual(first, second);
});

test("the global set is numbered from 1", () => {
  assert.deepEqual(buildGlobalItemSet(3), [1, 2, 3]);
});

test("a global set cannot be built with fewer than 2 items", () => {
  assert.throws(() => buildGlobalItemSet(1), { message: /at least 2.*got 1/ });
});

test("a config within every limit is valid", () => {
  const config = { globalSize: 2, subsetSize: 1, playerCount: 2 };
  assert.deepEqual(validateConfig(config), { status: "Valid" });
});

test("unexpected errors are not reported as invalid scenarios", () => {
  const clientAnswerFor = () => {
    throw new TypeError("broken client");
  };
  assert.throws(() => scenario({ clientAnswerFor }), TypeError);
});
