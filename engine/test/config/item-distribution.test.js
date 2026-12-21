// Item distribution, cases T, I and P: prototype/deliverable3/interaction4/config/item-distribution
import assert from "node:assert/strict";
import { describe, test } from "node:test";

import {
  buildGlobalItemSet,
  distributeItems,
  distributePlayerSets,
  validateCommonSizes,
  validateSetSizes,
} from "../../src/config/item-distribution.js";
import {
  invalidSizes,
  itemsOf,
  sizes,
  smallest,
} from "../support/guess-scenarios.js";
import {
  LowestRandomSource,
  SeededRandomSource,
} from "../support/random-sources.js";

const lowest = () => new LowestRandomSource().randomInteger;

describe("distributing the items", () => {
  test("T1 every set has its size and shares nothing", () => {
    const { randomInteger } = new SeededRandomSource();
    const partition = distributeItems(sizes, randomInteger);
    const all = itemsOf(partition).flat();
    assert.deepEqual(
      itemsOf(partition).map((items) => items.length),
      [2, 2, 2, 2],
    );
    assert.equal(new Set(all).size, 8);
    assert.equal(partition.remainingItemSet.length, 2);
  });

  test("T2 the Final Answer Set comes first, then position 1", () => {
    const partition = distributeItems(sizes, lowest());
    assert.deepEqual(itemsOf(partition), [
      [1, 2],
      [3, 4],
      [5, 6],
      [7, 8],
    ]);
    assert.deepEqual(partition.remainingItemSet, [9, 10]);
  });

  test("T3 the last player may get the last items", () => {
    const partition = distributeItems({ ...sizes, globalSize: 8 }, lowest());
    assert.deepEqual(itemsOf(partition).at(-1), [7, 8]);
    assert.deepEqual(partition.remainingItemSet, []);
  });

  test("T4 the smallest game gives one item to each set", () => {
    const partition = distributeItems(smallest, lowest());
    assert.deepEqual(itemsOf(partition), [[1], [2], [3]]);
    assert.deepEqual(partition.remainingItemSet, []);
  });

  test("T5 no item is likelier to be in the Final Answer Set", () => {
    const counts = new Map();
    // Seeded, so the run repeats; the picks are still uniform.
    const { randomInteger } = new SeededRandomSource();
    for (let call = 0; call < 3000; call += 1) {
      for (const item of itemsOf(distributeItems(sizes, randomInteger))[0]) {
        counts.set(item, (counts.get(item) ?? 0) + 1);
      }
    }
    assert.equal(counts.size, 10);
    assert.ok(Math.min(...counts.values()) >= 450);
  });

  test("Player Sets are drawn from the items left only", () => {
    const sets = distributePlayerSets(
      [1, 2, 3, 4, 5],
      [2, 3, 4, 5],
      2,
      2,
      lowest(),
    );
    assert.deepEqual(
      sets.map((set) => [set.ownerPosition, set.items]),
      [
        [1, [2, 3]],
        [2, [4, 5]],
      ],
    );
  });
});

describe("invalid sizes", () => {
  const ids = ["I1", "I2", "I4", "I5", "I3"];
  invalidSizes.forEach(([what, changes, reason], index) => {
    test(`${ids[index]} ${what}`, () => {
      assert.deepEqual(validateSetSizes({ ...sizes, ...changes }), {
        status: "Invalid",
        reason,
      });
    });
  });

  test("the common sizes are checked without Player Sets", () => {
    const common = { ...sizes, playerSetSize: 0 };
    assert.deepEqual(validateCommonSizes(common), { status: "Valid" });
  });
});

describe("precondition failures", () => {
  test("P1 invalid sizes are not distributed", () => {
    assert.throws(
      () => distributeItems({ ...sizes, globalSize: 7 }, lowest()),
      { message: /not enough items for every set/ },
    );
  });

  test("P2 a Global Item Set needs 3 items", () => {
    assert.throws(() => buildGlobalItemSet(2), {
      message: /global item set must have at least 3 items/,
    });
  });
});
