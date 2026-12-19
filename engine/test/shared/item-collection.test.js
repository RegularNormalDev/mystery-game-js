// Cases T, I and P: prototype/deliverable3/interaction4/item-collection
import assert from "node:assert/strict";
import { describe, test } from "node:test";

import {
  SubsetKind,
  createSubset,
  findSubset,
  partitionItemSet,
} from "../../src/shared/item-collection.js";

const { FinalAnswerSet, PlayerSet, RemainingItemSet } = SubsetKind;
const G = [1, 2, 3, 4, 5];
const FA = (items) => ({
  kind: FinalAnswerSet,
  items,
  ownerPosition: null,
});
const PL = (ownerPosition, items) => ({
  kind: PlayerSet,
  items,
  ownerPosition,
});

function assertInvalid(result, reason) {
  assert.deepEqual(result, { status: "Invalid", reason });
}

describe("results", () => {
  test("T1 the smallest subset has 1 item", () => {
    assert.deepEqual(createSubset(G, FinalAnswerSet, [3]), FA([3]));
  });

  test("T2 the largest subset has all items but one", () => {
    assert.deepEqual(
      createSubset(G, FinalAnswerSet, [1, 2, 3, 4]),
      FA([1, 2, 3, 4]),
    );
  });

  test("T3 a player subset is owned by a position", () => {
    assert.deepEqual(createSubset(G, PlayerSet, [2, 5], 1), PL(1, [2, 5]));
  });

  test("T4 the Remaining Item Set is what is left over", () => {
    const subsets = [FA([1]), PL(1, [2]), PL(2, [3])];
    const partition = partitionItemSet(G, subsets);
    assert.deepEqual(partition.remainingItemSet, [4, 5]);
    const sizes = partition.subsets.map((subset) => subset.items.length);
    assert.equal(sizes.reduce((a, b) => a + b, 0) + 2, G.length);
  });

  test("T5 the Remaining Item Set may be empty", () => {
    const subsets = [FA([1]), PL(1, [2, 3]), PL(2, [4, 5])];
    assert.deepEqual(partitionItemSet(G, subsets).remainingItemSet, []);
  });

  test("T12 the smallest Global Item Set holds one item per set", () => {
    const subsets = [FA([1]), PL(1, [2]), PL(2, [3])];
    const partition = partitionItemSet([1, 2, 3], subsets);
    assert.deepEqual(partition.subsets, subsets);
    assert.deepEqual(partition.remainingItemSet, []);
  });

  test("T6 item order does not matter", () => {
    assert.deepEqual(
      partitionItemSet(G, [FA([5, 1])]).remainingItemSet,
      [2, 3, 4],
    );
  });

  test("T7 a new kind of subset follows the same rules", () => {
    const bonus = { kind: "Bonus", items: [2], ownerPosition: null };
    const partition = partitionItemSet(G, [bonus, FA([1])]);
    assert.deepEqual(partition.remainingItemSet, [3, 4, 5]);
  });

  test("T8 the inputs are unchanged and not shared", () => {
    const global = [...G];
    const subsets = [FA([1])];
    const partition = partitionItemSet(global, subsets);
    partition.globalItemSet.push(9);
    partition.subsets[0].items.push(9);
    assert.deepEqual(global, G);
    assert.deepEqual(subsets, [FA([1])]);
  });

  const owned = [FA([1]), PL(1, [2]), PL(2, [3])];

  test("T9 the final answer set is found", () => {
    const partition = partitionItemSet(G, owned);
    assert.deepEqual(findSubset(partition, FinalAnswerSet), FA([1]));
  });

  test("T10 a player subset is found by position", () => {
    const partition = partitionItemSet(G, owned);
    assert.deepEqual(findSubset(partition, PlayerSet, 2), PL(2, [3]));
  });

  test("T11 a missing subset is none", () => {
    const partition = partitionItemSet(G, [PL(1, [2])]);
    assert.equal(findSubset(partition, FinalAnswerSet), null);
  });
});

const noOwner = "a player set needs an owner position";
const shared = "subsets share an item";

describe("invalid input", () => {
  const badSubsets = [
    ["I1 empty", [FinalAnswerSet, []], "subset must not be empty"],
    ["I2 duplicate", [FinalAnswerSet, [1, 1]], "duplicate item"],
    [
      "I3 unknown item",
      [FinalAnswerSet, [6]],
      "item is not in the global item set",
    ],
    [
      "I4 whole set",
      [FinalAnswerSet, G],
      "subset must be smaller than the global item set",
    ],
    ["I5 player without owner", [PlayerSet, [1]], noOwner],
    ["I6 owner position 0", [PlayerSet, [1], 0], noOwner],
    [
      "I7 owned final answer set",
      [FinalAnswerSet, [1], 1],
      "only a player set has an owner",
    ],
    [
      "I8 remaining item set",
      [RemainingItemSet, [1]],
      "the remaining item set is computed, not created",
    ],
  ];

  for (const [name, [kind, items, owner], reason] of badSubsets) {
    test(name, () => {
      assertInvalid(createSubset(G, kind, items, owner), reason);
    });
  }

  const badPartitions = [
    ["I9 no subsets", [], "a partition needs at least one subset"],
    ["I10 final answer and player share", [FA([1, 2]), PL(1, [2, 3])], shared],
    ["I11 two players share", [PL(1, [1]), PL(2, [1])], shared],
    [
      "I12 two final answer sets",
      [FA([1]), FA([2])],
      "only one final answer set",
    ],
    [
      "I13 two subsets for a player",
      [PL(1, [1]), PL(1, [2])],
      "only one subset per player",
    ],
    [
      "I14 a hand-built record",
      [FA([9])],
      "item is not in the global item set",
    ],
  ];

  for (const [name, subsets, reason] of badPartitions) {
    test(name, () => {
      assertInvalid(partitionItemSet(G, subsets), reason);
    });
  }
});

describe("precondition failures", () => {
  const brokenSets = [
    ["P1 two items", [1, 2], /at least 3 items.*got \[1,2\]/],
    ["P2 a duplicate", [1, 1, 2], /must not contain duplicates.*got \[1,1,2\]/],
  ];

  for (const [name, globalItemSet, message] of brokenSets) {
    test(name, () => {
      assert.throws(() => createSubset(globalItemSet, FinalAnswerSet, [1]), {
        message,
      });
      assert.throws(() => partitionItemSet(globalItemSet, [FA([1])]), {
        message,
      });
    });
  }
});
