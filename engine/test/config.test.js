// Cases T, I and R: prototype/deliverable2/interaction1/config
import assert from "node:assert/strict";
import { describe, test } from "node:test";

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
const unknownItem = ([first, second]) => [first, second, 99];
const duplicateAnswer = ([first]) => [first, first];
// The first item not in the Final Answer Set replaces one of its items.
const wrongAnswer = (finalAnswerSet) => {
  let other = 1;
  while (finalAnswerSet.includes(other)) {
    other += 1;
  }
  return [other, ...finalAnswerSet.slice(1)];
};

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

describe("game results", () => {
  test("T1 a correct client answer wins the match", () => {
    assert.deepEqual(scenario(average), {
      status: Completed,
      reason: null,
      clientStatus: Winner,
      winnerPosition: 1,
    });
  });

  test("T2 a wrong client answer lets the match continue", () => {
    const result = scenario({ ...average, clientAnswerFor: wrongAnswer });
    assert.equal(result.clientStatus, Eliminated);
    assert.equal(result.winnerPosition, 2);
  });

  test("T3 after a wrong client answer, opponents decide the winner", () => {
    const result = scenario({ playerCount: 3, clientAnswerFor: wrongAnswer });
    assert.equal(result.status, Completed);
    assert.equal(result.clientStatus, Eliminated);
    assert.ok([2, 3].includes(result.winnerPosition));
  });

  test("T4 the largest subset can be won", () => {
    const result = scenario({ subsetSize: 4 });
    assert.equal(result.clientStatus, Winner);
    assert.equal(result.winnerPosition, 1);
  });
});

const tooFewItems = "global set must have at least 2 items";
const emptyCollection = "final answer set must not be empty";
const subsetTooLarge = "subset must be smaller than the global set";
const tooFewPlayers = "at least 2 players are needed";
const wrongSize = "size differs from the Final Answer Set";

describe("invalid input", () => {
  const invalidScenarios = [
    ["I1 an empty global set", { globalSize: 0 }, tooFewItems],
    ["I2 a global set of one", { globalSize: 1, subsetSize: 1 }, tooFewItems],
    ["I3 an empty subset", { subsetSize: 0 }, emptyCollection],
    ["I4 a subset above the set size", { subsetSize: 6 }, subsetTooLarge],
    ["I5 a subset of the whole set", { subsetSize: 5 }, subsetTooLarge],
    ["I6 a single player", { playerCount: 1 }, tooFewPlayers],
    ["I7 no players", { playerCount: 0 }, tooFewPlayers],
    ["I8 an empty answer", { clientAnswerFor: emptyAnswer }, "empty answer"],
    ["I9 a duplicate", { clientAnswerFor: duplicateAnswer }, "duplicate item"],
    [
      "I10 a short answer",
      { ...average, clientAnswerFor: shortAnswer },
      wrongSize,
    ],
    [
      "I11 an unknown item",
      { ...average, clientAnswerFor: unknownItem },
      "item is not in the global set",
    ],
  ];

  for (const [name, overrides, reason] of invalidScenarios) {
    test(name, () => {
      assertInvalid(scenario(overrides), reason);
    });
  }
});

function scale(randomInteger) {
  return runScale([1, 5], [2], [1, 3], wrongAnswer, randomInteger);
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
