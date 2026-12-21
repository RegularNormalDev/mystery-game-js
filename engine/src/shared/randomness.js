// Spec: prototype/deliverable3/interaction4/randomness
import { hasDuplicate } from "./item-collection.js";
import { invalid } from "./verdict.js";

/** @typedef {import("./item-collection.js").Item} Item */
/** @typedef {(low: number, high: number) => number} RandomInteger Inclusive. */

/**
 * Picks distinct items with equal chance, so a match can draw its Final Answer Set
 * from the Global Item Set, or from what is left of it while the items are distributed. The set is not
 * modified and the order is random.
 *
 * @example
 * pickRandomItems([1, 3, 9], 2, (low) => low); // [1, 3]
 *
 * @param {Item[]} itemSet At least 2 items, no duplicates.
 * @param {number} count From 1 to one less than the size of the set.
 * @param {RandomInteger} randomInteger
 * @returns {Item[] | import("./verdict.js").Invalid}
 * @throws {Error} With fewer than 2 items or a duplicate.
 */
export function pickRandomItems(itemSet, count, randomInteger) {
  assertItemSet(itemSet);

  if (count < 1) {
    return invalid("count must be at least 1");
  }
  if (count >= itemSet.length) {
    return invalid("count must be smaller than the size of the set");
  }
  return shuffleFirst([...itemSet], count, randomInteger);
}

/**
 * Its own minimum, one item to pick and one to leave: while the sets are distributed, fewer
 * items than a Global Item Set holds can be left.
 *
 * @param {Item[]} itemSet
 * @throws {Error} With fewer than 2 items or a duplicate.
 */
function assertItemSet(itemSet) {
  const received = JSON.stringify(itemSet);
  if (itemSet.length < 2) {
    throw new Error(
      `the item set must have at least 2 items: expected 2 or more, got ${received}`,
    );
  }
  if (hasDuplicate(itemSet)) {
    throw new Error(
      `the item set must not contain duplicates: expected distinct items, got ${received}`,
    );
  }
}

/**
 * Partial Fisher-Yates: only the positions that are returned get shuffled.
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
