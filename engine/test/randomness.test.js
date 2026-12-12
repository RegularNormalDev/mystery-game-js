// Cases T1-T10: prototype/deliverable1/interaction4/randomness
import assert from "node:assert/strict";
import { test } from "node:test";

import { INVALID_SELECTION, pickRandomItems } from "../src/randomness.js";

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

test("T1 one item comes from the set", () => {
  assertDistinctItemsFrom(pickFromSet([1, 3, 9], 1), [1, 3, 9], 1);
});

test("T2 the whole set cannot be picked", () => {
  assert.equal(pickFromSet([1, 3, 9], 3), INVALID_SELECTION);
});

test("T3 two items are distinct and from the set", () => {
  assertDistinctItemsFrom(pickFromSet([1, 3, 9], 2), [1, 3, 9], 2);
});

test("T4 a count of zero is invalid", () => {
  assert.equal(pickFromSet([1, 3, 9], 0), INVALID_SELECTION);
});

test("T5 a count above the set size is invalid", () => {
  assert.equal(pickFromSet([1, 3, 9], 4), INVALID_SELECTION);
});

test("T6 a set of one item is an invalid setup", () => {
  assert.throws(() => pickFromSet([1], 1), {
    message: /at least 2 items.*got \[1\]/,
  });
});

test("T7 the lowest random values keep the set order", () => {
  const { randomInteger } = new LowestRandomSource();
  assert.deepEqual(pickRandomItems([1, 3, 9], 2, randomInteger), [1, 3]);
});

test("T8 every item is picked roughly one third of the time", () => {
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

test("T9 an empty set is an invalid setup", () => {
  assert.throws(() => pickFromSet([], 1), {
    message: /at least 2 items.*got \[\]/,
  });
});

test("T10 the largest count is one less than the set size", () => {
  assertDistinctItemsFrom(pickFromSet([1, 3, 9], 1), [1, 3, 9], 1);
  assertDistinctItemsFrom(pickFromSet([1, 3, 9], 2), [1, 3, 9], 2);
});

test("a set with duplicates is an invalid setup", () => {
  assert.throws(() => pickFromSet([1, 1], 1), {
    message: /must not contain duplicates.*got \[1,1\]/,
  });
});

test("the global set is not modified", () => {
  const globalItemSet = [1, 3, 9];
  pickFromSet(globalItemSet, 2);
  assert.deepEqual(globalItemSet, [1, 3, 9]);
});
