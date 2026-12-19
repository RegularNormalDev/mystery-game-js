// Guessing response flow, cases G, GI and R3 to R4:
// prototype/deliverable3/interaction2/config
import assert from "node:assert/strict";
import { describe, test } from "node:test";

import {
  Flow,
  ScenarioStatus,
  dealPlayerSets,
  randomOpponentResponse,
  validateGuessingResponseConfig,
  runGuessingResponseScale,
  runScenario,
} from "../../src/config/config.js";
import { SubsetKind } from "../../src/shared/item-collection.js";
import { show, skip } from "../support/player-sets.js";
import {
  LowestRandomSource,
  ScriptedRandomSource,
  SeededRandomSource,
} from "../support/random-sources.js";

const { Completed, Invalid } = ScenarioStatus;

// Shows the first guessed item it holds, or skips.
const validClient = (playerSet, guess) => {
  const held = guess.find((item) => playerSet.includes(item));
  return held === undefined ? skip : show(held);
};

function scenario(overrides, source = new LowestRandomSource()) {
  const config = {
    flow: Flow.GuessingResponse,
    globalSize: 10,
    playerCount: 3,
    playerSetSize: 3,
    guessSize: 3,
    clientResponseFor: validClient,
    ...overrides,
  };
  return runScenario(config, source.randomInteger);
}

const itemsOf = (partition) => partition.subsets.map((subset) => subset.items);

const G3 = { globalSize: 6, playerCount: 2, playerSetSize: 3, guessSize: 5 };
const G4 = { globalSize: 20, playerCount: 2, playerSetSize: 1, guessSize: 1 };
const g4Source = () => new ScriptedRandomSource(["low", "low", "high"]);

describe("results", () => {
  test("G1 each player gets a Player Set and the rest remains", () => {
    const { status, partition } = scenario({});
    assert.equal(status, Completed);
    assert.ok(
      partition.subsets.every(({ kind }) => kind === SubsetKind.PlayerSet),
    );
    assert.deepEqual(
      itemsOf(partition).map((items) => items.length),
      [3, 3, 3],
    );
    assert.equal(partition.remainingItemSet.length, 1);
    const dealt = itemsOf(partition).flat();
    assert.equal(new Set(dealt).size, dealt.length);
  });

  test("G2 with all items dealt, the holder of the guess shows it", () => {
    const sizes = { globalSize: 6, playerSetSize: 2, guessSize: 1 };
    const result = scenario(sizes, new SeededRandomSource());
    const [item] = result.guess;
    const holder = result.partition.subsets.find(({ items }) =>
      items.includes(item),
    );
    assert.deepEqual(result.partition.remainingItemSet, []);
    assert.equal(result.shownBy, holder.ownerPosition);
    assert.equal(result.shownItem, item);
  });

  test("G3 the client chooses which matching item to show", () => {
    const lastHeld = (playerSet, guess) =>
      show(guess.filter((item) => playerSet.includes(item)).at(-1));
    const result = scenario({ ...G3, clientResponseFor: lastHeld });
    assert.equal(result.shownBy, 1);
    assert.equal(result.shownItem, 3);
  });

  test("G4 nothing is shown when everyone skips", () => {
    const result = scenario(G4, g4Source());
    assert.deepEqual(itemsOf(result.partition), [[1], [2]]);
    assert.deepEqual(result.guess, [20]);
    assert.equal(result.status, Completed);
    assert.equal(result.shownBy, null);
    assert.equal(result.shownItem, null);
  });

  test("G5 a guess of all items but one is always answered", () => {
    const sizes = { playerCount: 2, playerSetSize: 1, guessSize: 9 };
    const result = scenario(sizes, new SeededRandomSource());
    assert.notEqual(result.shownItem, null);
  });

  test("G6 final answer settings are ignored", () => {
    assert.equal(scenario({ finalAnswerSetSize: 20 }).status, Completed);
  });

  test("G7 a later player shows after a skip", () => {
    const result = scenario(G4, new ScriptedRandomSource([0, 0, 1, 0]));
    assert.deepEqual(itemsOf(result.partition), [[1], [2]]);
    assert.deepEqual(result.guess, [2]);
    assert.equal(result.shownBy, 2);
    assert.equal(result.shownItem, 2);
  });

  test("G8 the smallest global set leaves one item over", () => {
    const sizes = { globalSize: 3, playerCount: 2, playerSetSize: 1 };
    const result = scenario({ ...sizes, guessSize: 1 });
    assert.equal(result.status, Completed);
    assert.deepEqual(itemsOf(result.partition), [[1], [2]]);
    assert.deepEqual(result.partition.remainingItemSet, [3]);
  });

  test("the client cannot change the guess or its set", () => {
    const meddling = (playerSet, guess) => {
      const response = validClient(playerSet, guess);
      playerSet.length = 0;
      guess.length = 0;
      return response;
    };
    const result = scenario({ ...G3, clientResponseFor: meddling });
    assert.equal(result.guess.length, 5);
    assert.equal(result.partition.subsets[0].items.length, 3);
  });
});

function assertInvalid(result, reason) {
  assert.equal(result.status, Invalid);
  assert.equal(result.reason, reason);
  assert.equal(result.partition, null);
}

describe("invalid input", () => {
  const invalidConfigs = [
    [
      "GI1 two items",
      { globalSize: 2 },
      "global set must have at least 3 items",
    ],
    ["GI2 one player", { playerCount: 1 }, "at least 2 players are needed"],
    ["GI3 empty sets", { playerSetSize: 0 }, "player set must not be empty"],
    [
      "GI4 too many items to deal",
      { globalSize: 5, playerSetSize: 2 },
      "not enough items to deal every player set",
    ],
    ["GI5 an empty guess", { guessSize: 0 }, "guess must not be empty"],
    [
      "GI6 a guess of the whole set",
      { globalSize: 5, playerSetSize: 1, guessSize: 5 },
      "guess must be smaller than the global set",
    ],
  ];

  for (const [name, overrides, reason] of invalidConfigs) {
    test(name, () => {
      assertInvalid(scenario(overrides), reason);
    });
  }

  test("GI7 a client that skips a match", () => {
    const result = scenario({ ...G3, clientResponseFor: () => skip });
    assertInvalid(result, "a matching item must be shown");
  });

  test("GI8 a client that shows an unknown item", () => {
    const result = scenario({ ...G3, clientResponseFor: () => show(99) });
    assertInvalid(result, "only a matching item can be shown");
  });

  test("GI9 a client that shows with no match", () => {
    const overrides = { ...G4, clientResponseFor: () => show(1) };
    const result = scenario(overrides, g4Source());
    assertInvalid(result, "no matching item: the response must be Skip");
  });

  test("unexpected errors are not reported as invalid scenarios", () => {
    const clientResponseFor = () => {
      throw new TypeError("broken client");
    };
    assert.throws(() => scenario({ clientResponseFor }), TypeError);
  });
});

describe("setting up a round by hand", () => {
  test("validateGuessingResponseConfig names the first broken rule", () => {
    const sizes = {
      globalSize: 10,
      playerCount: 4,
      playerSetSize: 2,
      guessSize: 3,
    };
    assert.deepEqual(validateGuessingResponseConfig(sizes), {
      status: "Valid",
    });
    assert.equal(
      validateGuessingResponseConfig({ ...sizes, guessSize: 10 }).reason,
      "guess must be smaller than the global set",
    );
  });

  test("dealPlayerSets gives each position its own items", () => {
    const { randomInteger } = new LowestRandomSource();
    const playerSets = dealPlayerSets([1, 2, 3, 4], 2, 2, randomInteger);
    assert.deepEqual(
      playerSets.map(({ ownerPosition, items }) => [ownerPosition, items]),
      [
        [1, [1, 2]],
        [2, [3, 4]],
      ],
    );
  });

  test("randomOpponentResponse picks one of the allowed responses", () => {
    const { partition } = scenario(G4, g4Source());
    const { randomInteger } = new LowestRandomSource();
    assert.deepEqual(
      randomOpponentResponse(partition, 2, [2], randomInteger),
      show(2),
    );
    assert.deepEqual(
      randomOpponentResponse(partition, 2, [20], randomInteger),
      skip,
    );
  });
});

function scale(source) {
  return runGuessingResponseScale(
    [6],
    [2],
    [1, 4],
    [1, 6],
    validClient,
    source.randomInteger,
  );
}

describe("scale runs", () => {
  test("R3 every combination has a row, invalid ones included", () => {
    const noDeal = "not enough items to deal every player set";
    assert.deepEqual(
      scale(new SeededRandomSource()).map((row) => row.reason),
      [null, "guess must be smaller than the global set", noDeal, noDeal],
    );
  });

  test("R4 the same random source values give the same report", () => {
    assert.deepEqual(
      scale(new SeededRandomSource()),
      scale(new SeededRandomSource()),
    );
  });
});
