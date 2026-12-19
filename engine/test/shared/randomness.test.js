// Cases T, I and P: prototype/deliverable3/interaction4/randomness
import assert from "node:assert/strict";
import { describe, test } from "node:test";

import { pickRandomItems } from "../../src/shared/randomness.js";

class LowestRandomSource {
  randomInteger = (low) => low;
}

// Seeded (Park-Miller), so the distribution test gives the same result every run.
class SeededRandomSource {
  #state = 42;

  randomInteger = (low, high) => {
    this.#state = (this.#state * 48271) % 2147483647;
    return low + (this.#state % (high - low + 1));
  };
}

function pickFromSet(globalItemSet, count) {
  const { randomInteger } = new SeededRandomSource();
  return pickRandomItems(globalItemSet, count, randomInteger);
}

function assertDistinctItemsFrom(selection, globalItemSet, count) {
  assert.equal(selection.length, count);
  assert.equal(new Set(selection).size, count);
  assert.ok(selection.every((item) => globalItemSet.includes(item)));
}

describe("results", () => {
  test("T1 the smallest count picks one item of the set", () => {
    assertDistinctItemsFrom(pickFromSet([1, 3, 9], 1), [1, 3, 9], 1);
  });

  test("T2 the largest count picks all items but one", () => {
    assertDistinctItemsFrom(pickFromSet([1, 3, 9], 2), [1, 3, 9], 2);
  });

  test("T3 the lowest random values keep the set order", () => {
    const { randomInteger } = new LowestRandomSource();
    assert.deepEqual(pickRandomItems([1, 3, 9], 2, randomInteger), [1, 3]);
  });

  test("T5 the 2 items left while the items are distributed can be picked from", () => {
    assertDistinctItemsFrom(pickFromSet([1, 3], 1), [1, 3], 1);
  });

  test("T4 every item is picked roughly one third of the time", () => {
    const { randomInteger } = new SeededRandomSource();
    const picks = new Map([
      [1, 0],
      [3, 0],
      [9, 0],
    ]);
    for (let round = 0; round < 3000; round += 1) {
      const [item] = pickRandomItems([1, 3, 9], 1, randomInteger);
      picks.set(item, picks.get(item) + 1);
    }
    assert.ok([...picks.values()].every((times) => times >= 800));
  });

  test("the Global Item Set is not modified", () => {
    const globalItemSet = [1, 3, 9];
    pickFromSet(globalItemSet, 2);
    assert.deepEqual(globalItemSet, [1, 3, 9]);
  });
});

describe("invalid input", () => {
  const tooLarge = "count must be smaller than the size of the set";
  const invalidCounts = [
    ["I1 a count equal to the set size", 3, tooLarge],
    ["I2 a count of zero", 0, "count must be at least 1"],
    ["I3 a count above the set size", 4, tooLarge],
  ];

  for (const [name, count, reason] of invalidCounts) {
    test(name, () => {
      assert.deepEqual(pickFromSet([1, 3, 9], count), {
        status: "Invalid",
        reason,
      });
    });
  }
});

describe("precondition failures", () => {
  const brokenSets = [
    ["P1 a set of one item", [1], /at least 2 items.*got \[1\]/],
    ["P2 an empty set", [], /at least 2 items.*got \[\]/],
    ["P3 a duplicate", [1, 1, 3], /must not contain duplicates.*got \[1,1,3\]/],
  ];

  for (const [name, globalItemSet, message] of brokenSets) {
    test(name, () => {
      assert.throws(() => pickFromSet(globalItemSet, 1), { message });
    });
  }
});
