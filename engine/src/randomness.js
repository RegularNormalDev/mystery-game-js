// Spec: prototype/deliverable1/interaction4/randomness
import { hasDuplicate } from "./item-set.js";

/** @typedef {import("./item-set.js").Item} Item */
/** @typedef {(low: number, high: number) => number} RandomInteger Inclusive. */

/** The answer to a request for fewer than 1 item, or for the whole set or more. */
export const INVALID_SELECTION = "Invalid";

/**
 * Picks distinct items with equal chance, so a round can draw its collection
 * from the global set. The set is not modified and the order is random.
 *
 * @example
 * pickRandomItems([1, 3, 9], 2, (low) => low); // [1, 3]
 *
 * @param {Item[]} globalItemSet At least 2 items, no duplicates.
 * @param {number} count From 1 to one less than the size of the set.
 * @param {RandomInteger} randomInteger
 * @returns {Item[] | "Invalid"}
 * @throws {Error} When the global set breaks its precondition.
 */
export function pickRandomItems(globalItemSet, count, randomInteger) {
  assertGlobalItemSet(globalItemSet);

  if (count < 1 || count >= globalItemSet.length) {
    return INVALID_SELECTION;
  }
  return shuffleFirst([...globalItemSet], count, randomInteger);
}

/**
 * Partial Fisher-Yates (D2): only the positions that are returned get shuffled.
 *
 * @param {Item[]} pool A copy, reordered in place.
 * @param {number} count
 * @param {RandomInteger} randomInteger
 * @returns {Item[]}
 */
function shuffleFirst(pool, count, randomInteger) {
  for (let position = 0; position < count; position += 1) {
    const chosen = randomInteger(position, pool.length - 1);
    [pool[position], pool[chosen]] = [pool[chosen], pool[position]];
  }
  return pool.slice(0, count);
}

/** @param {Item[]} globalItemSet */
function assertGlobalItemSet(globalItemSet) {
  if (globalItemSet.length < 2) {
    rejectGlobalItemSet("must have at least 2 items", globalItemSet);
  }
  if (hasDuplicate(globalItemSet)) {
    rejectGlobalItemSet("must not contain duplicates", globalItemSet);
  }
}

/**
 * @param {string} reason
 * @param {Item[]} globalItemSet
 * @returns {never}
 */
function rejectGlobalItemSet(reason, globalItemSet) {
  const received = JSON.stringify(globalItemSet);
  throw new Error(
    `the global set ${reason}: expected two or more distinct items, got ${received}`,
  );
}
