// Spec: prototype/deliverable3/interaction4/item-collection
// The sets of items of a game. It receives items; drawing them is randomness.
import { VALID, invalid, isInvalid } from "./verdict.js";

/** @typedef {number} Item */
/** @typedef {import("./verdict.js").Invalid} Invalid */
/**
 * @typedef {object} ItemSubset
 * @property {string} kind A SubsetKind, or any later one.
 * @property {Item[]} items
 * @property {number | null} ownerPosition Only a Player Set has one.
 */
/**
 * @typedef {object} Partition
 * @property {Item[]} globalItemSet
 * @property {ItemSubset[]} subsets
 * @property {Item[]} remainingItemSet The global items in no subset.
 */

export const SubsetKind = Object.freeze({
  FinalAnswerSet: "FinalAnswerSet",
  PlayerSet: "PlayerSet",
  RemainingItemSet: "RemainingItemSet",
});

/**
 * Tells whether a list of items breaks the "each item once" rule of a set.
 *
 * @example
 * hasDuplicate([1, 1, 3]); // true
 *
 * @param {Item[]} items
 * @returns {boolean}
 */
export function hasDuplicate(items) {
  return new Set(items).size !== items.length;
}

/**
 * One item for the Final Answer Set and one for each of 2 players, at least.
 *
 * @param {Item[]} globalItemSet
 * @throws {Error} With fewer than 3 items or a duplicate.
 */
function assertGlobalItemSet(globalItemSet) {
  if (globalItemSet.length < 3) {
    rejectGlobalItemSet("must have at least 3 items", globalItemSet);
  }
  if (hasDuplicate(globalItemSet)) {
    rejectGlobalItemSet("must not contain duplicates", globalItemSet);
  }
}

/**
 * Makes one subset of the Global Item Set.
 *
 * @example
 * createSubset([1, 2, 3], SubsetKind.PlayerSet, [2], 1).items; // [2]
 *
 * @param {Item[]} globalItemSet
 * @param {string} kind
 * @param {Item[]} items
 * @param {number | null} [ownerPosition]
 * @returns {ItemSubset | Invalid}
 * @throws {Error} When the Global Item Set breaks its precondition.
 */
export function createSubset(globalItemSet, kind, items, ownerPosition = null) {
  assertGlobalItemSet(globalItemSet);

  if (kind === SubsetKind.RemainingItemSet) {
    return invalid("the remaining item set is computed, not created");
  }
  const itemCheck = validateItems(globalItemSet, items);
  if (isInvalid(itemCheck)) {
    return itemCheck;
  }
  const ownerCheck = validateOwner(kind, ownerPosition);
  if (isInvalid(ownerCheck)) {
    return ownerCheck;
  }
  return { kind, items: [...items], ownerPosition };
}

/**
 * Splits the Global Item Set into subsets that share no item, plus what remains.
 *
 * @example
 * const set = createSubset([1, 2, 3], SubsetKind.FinalAnswerSet, [2]);
 * partitionItemSet([1, 2, 3], [set]).remainingItemSet; // [1, 3]
 *
 * @param {Item[]} globalItemSet
 * @param {ItemSubset[]} subsets At least one.
 * @returns {Partition | Invalid}
 * @throws {Error} When the Global Item Set breaks its precondition.
 */
export function partitionItemSet(globalItemSet, subsets) {
  assertGlobalItemSet(globalItemSet);

  if (subsets.length === 0) {
    return invalid("a partition needs at least one subset");
  }
  const checked = recreateSubsets(globalItemSet, subsets);
  const broken = checked.find(isInvalid) ?? validateSubsetsTogether(checked);
  if (isInvalid(broken)) {
    return broken;
  }
  return {
    globalItemSet: [...globalItemSet],
    subsets: checked,
    remainingItemSet: computeRemainingItemSet(globalItemSet, checked),
  };
}

/**
 * @example
 * findSubset(partition, SubsetKind.PlayerSet, 2);
 *
 * @param {Partition} partition
 * @param {string} kind
 * @param {number | null} [ownerPosition]
 * @returns {ItemSubset | null}
 */
export function findSubset(partition, kind, ownerPosition = null) {
  const found = partition.subsets.find(
    (subset) => subset.kind === kind && subset.ownerPosition === ownerPosition,
  );
  return found ?? null;
}

/**
 * A record may not come from createSubset, so each one is checked again.
 *
 * @param {Item[]} globalItemSet
 * @param {ItemSubset[]} subsets
 * @returns {(ItemSubset | Invalid)[]}
 */
function recreateSubsets(globalItemSet, subsets) {
  return subsets.map((subset) =>
    createSubset(
      globalItemSet,
      subset.kind,
      subset.items,
      subset.ownerPosition,
    ),
  );
}

/**
 * The item rules of any subset.
 *
 * @example
 * validateItems([1, 2, 3], [3, 3]).reason; // "duplicate item"
 *
 * @param {Item[]} globalItemSet
 * @param {Item[]} items
 * @param {string} [name] What is being checked, used in the reasons.
 * @returns {{ status: "Valid" } | Invalid}
 */
export function validateItems(globalItemSet, items, name = "subset") {
  if (items.length === 0) {
    return invalid(`${name} must not be empty`);
  }
  if (hasDuplicate(items)) {
    return invalid("duplicate item");
  }
  if (!items.every((item) => globalItemSet.includes(item))) {
    return invalid("item is not in the global item set");
  }
  if (items.length === globalItemSet.length) {
    return invalid(`${name} must be smaller than the global item set`);
  }
  return VALID;
}

/**
 * @param {string} kind
 * @param {number | null} ownerPosition
 * @returns {{ status: "Valid" } | Invalid}
 */
function validateOwner(kind, ownerPosition) {
  const isPlayerSet = kind === SubsetKind.PlayerSet;
  if (isPlayerSet && (ownerPosition === null || ownerPosition < 1)) {
    return invalid("a player set needs an owner position");
  }
  if (!isPlayerSet && ownerPosition !== null) {
    return invalid("only a player set has an owner");
  }
  return VALID;
}

/**
 * @param {ItemSubset[]} subsets
 * @returns {{ status: "Valid" } | Invalid}
 */
function validateSubsetsTogether(subsets) {
  if (hasDuplicate(subsets.flatMap((subset) => subset.items))) {
    return invalid("subsets share an item");
  }
  const kinds = subsets.map((subset) => subset.kind);
  if (
    kinds.indexOf(SubsetKind.FinalAnswerSet) !==
    kinds.lastIndexOf(SubsetKind.FinalAnswerSet)
  ) {
    return invalid("only one final answer set");
  }
  const owners = subsets
    .filter((subset) => subset.kind === SubsetKind.PlayerSet)
    .map((subset) => subset.ownerPosition);
  if (hasDuplicate(owners)) {
    return invalid("only one subset per player");
  }
  return VALID;
}

/**
 * @param {Item[]} globalItemSet
 * @param {ItemSubset[]} subsets
 * @returns {Item[]}
 */
function computeRemainingItemSet(globalItemSet, subsets) {
  const taken = new Set(subsets.flatMap((subset) => subset.items));
  return globalItemSet.filter((item) => !taken.has(item));
}

/**
 * @param {string} reason
 * @param {Item[]} globalItemSet
 * @returns {never}
 */
function rejectGlobalItemSet(reason, globalItemSet) {
  const received = JSON.stringify(globalItemSet);
  throw new Error(
    `the global item set ${reason}: expected three or more distinct items, got ${received}`,
  );
}
