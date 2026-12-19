// Guessing response flow, cases G, GI, R3 and R4:
// prototype/deliverable3/interaction3/isolated-config
import assert from "node:assert/strict";
import { describe, test } from "node:test";

import { Hidden } from "../../src/guess/guess.js";
import {
  Flow,
  ScenarioStatus,
  dealPlayerSets,
  randomOpponentResponse,
  runGuessingResponseScale,
  runScenario,
  validateSetSizes,
} from "../../src/isolated-config/isolated-config.js";
import {
  aimedAt,
  aimedAtSmallest,
  invalidSizes,
  itemsOf,
  sizes,
  smallest,
} from "../support/guess-scenarios.js";
import { show, skip } from "../support/player-sets.js";
import {
  LowestRandomSource,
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
    ...sizes,
    clientResponseFor: validClient,
    ...overrides,
  };
  return runScenario(config, source.randomInteger);
}

const aimed = (guess, overrides) => scenario(overrides, aimedAt(guess));

describe("results", () => {
  test("G1 every set is dealt and position 1 guesses", () => {
    const result = scenario({}, new SeededRandomSource());
    const { status, partition, outcome } = result;
    assert.equal(status, Completed);
    assert.deepEqual(
      itemsOf(partition).map((items) => items.length),
      [2, 2, 2, 2],
    );
    assert.equal(partition.remainingItemSet.length, 2);
    assert.equal(new Set(itemsOf(partition).flat()).size, 8);
    assert.equal(outcome.guesserPosition, 1);
    assert.equal(outcome.guess.length, 2);
  });

  test("G2 the client is asked first and ends the round", () => {
    const { outcome, partition } = aimed([5, 7]);
    assert.deepEqual(itemsOf(partition), [
      [1, 2],
      [3, 4],
      [5, 6],
      [7, 8],
    ]);
    assert.equal(outcome.shownBy, 2);
    assert.equal(outcome.shownItem, 5);
    assert.deepEqual(outcome.skippedBy, []);
  });

  test("G3 the client chooses which matching item to show", () => {
    for (const item of [5, 6]) {
      const result = aimed([5, 6], { clientResponseFor: () => show(item) });
      assert.equal(result.outcome.shownItem, item);
    }
  });

  test("G4 nothing is shown when everyone skips", () => {
    const { status, outcome } = aimed([1, 3]);
    assert.equal(status, Completed);
    assert.equal(outcome.shownBy, null);
    assert.deepEqual(outcome.skippedBy, [2, 3]);
  });

  test("G6 the settings of another flow are ignored", () => {
    const clientGuessFor = () => [9, 10];
    assert.deepEqual(aimed([5, 7], { clientGuessFor }), aimed([5, 7]));
  });

  test("G7 the client does not see what another player shows", () => {
    const { outcome, seenBy } = aimed([7, 9]);
    assert.equal(outcome.shownBy, 3);
    assert.equal(seenBy[0].shownItem, 7);
    assert.equal(seenBy[1].shownItem, Hidden);
  });

  test("G8 in the smallest game only the client is asked", () => {
    const shown = [1, 2, 3].map(
      (item) => scenario(smallest, aimedAtSmallest(item)).outcome.shownItem,
    );
    assert.deepEqual(shown, [null, null, 3]);
  });

  test("the client cannot change the guess or its set", () => {
    const meddling = (playerSet, guess) => {
      const response = validClient(playerSet, guess);
      playerSet.length = 0;
      guess.length = 0;
      return response;
    };
    const result = aimed([5, 7], { clientResponseFor: meddling });
    assert.equal(result.outcome.guess.length, 2);
    assert.equal(result.partition.subsets[2].items.length, 2);
  });
});

function assertInvalid(result, reason) {
  assert.equal(result.status, Invalid);
  assert.equal(result.reason, reason);
  assert.equal(result.partition, null);
  assert.equal(result.outcome, null);
}

describe("invalid input", () => {
  invalidSizes.forEach(([name, overrides, reason], index) => {
    test(`GI${index + 1} ${name}`, () => {
      assertInvalid(scenario(overrides), reason);
    });
  });

  const refused = [
    [
      "GI7 a client that skips a match",
      [5, 7],
      skip,
      "a matching item must be shown",
    ],
    [
      "GI8 a client that shows an unknown item",
      [5, 7],
      show(99),
      "only a matching item can be shown",
    ],
    [
      "GI9 a client that shows with no match",
      [1, 3],
      show(1),
      "no matching item: the response must be Skip",
    ],
  ];

  for (const [name, guess, response, reason] of refused) {
    test(name, () => {
      const clientResponseFor = () => response;
      assertInvalid(aimed(guess, { clientResponseFor }), reason);
    });
  }

  test("unexpected errors are not reported as invalid scenarios", () => {
    const clientResponseFor = () => {
      throw new TypeError("broken client");
    };
    assert.throws(() => scenario({ clientResponseFor }), TypeError);
  });
});

describe("setting up a round by hand", () => {
  test("validateSetSizes names the first broken rule", () => {
    assert.deepEqual(validateSetSizes(sizes), { status: "Valid" });
    assert.equal(
      validateSetSizes({ ...sizes, playerSetSize: 5 }).reason,
      "not enough items to deal every set",
    );
  });

  test("dealPlayerSets gives each position its own items", () => {
    const { randomInteger } = new LowestRandomSource();
    const all = [1, 2, 3, 4, 5];
    const playerSets = dealPlayerSets(all, [2, 3, 4, 5], 2, 2, randomInteger);
    assert.deepEqual(
      playerSets.map(({ ownerPosition, items }) => [ownerPosition, items]),
      [
        [1, [2, 3]],
        [2, [4, 5]],
      ],
    );
  });

  test("randomOpponentResponse picks one of the allowed responses", () => {
    const { partition } = scenario({});
    const { randomInteger } = new LowestRandomSource();
    assert.deepEqual(
      randomOpponentResponse(partition, 2, [5, 7], randomInteger),
      show(5),
    );
    assert.deepEqual(
      randomOpponentResponse(partition, 2, [1, 9], randomInteger),
      skip,
    );
  });
});

function scale() {
  const { randomInteger } = new SeededRandomSource();
  return runGuessingResponseScale(
    [6],
    [1, 0],
    [2],
    [1, 4],
    validClient,
    randomInteger,
  );
}

describe("scale runs", () => {
  test("R3 every combination has a row, invalid ones included", () => {
    const empty = "final answer set must not be empty";
    assert.deepEqual(
      scale().map((row) => row.reason),
      [null, "not enough items to deal every set", empty, empty],
    );
  });

  test("R4 the same random source values give the same report", () => {
    assert.deepEqual(scale(), scale());
  });
});
