// Spec: prototype/deliverable2/interaction5/randomness
import { assertGlobalItemSet } from "./item-collection.js";
import { invalid } from "./verdict.js";

/** @typedef {import("./item-collection.js").Item} Item */
/** @typedef {(low: number, high: number) => number} RandomInteger Inclusive. */

/**
 * Picks distinct items with equal chance, so a round can draw its Final Answer Set
 * from the global set. The set is not modified and the order is random.
 *
 * @example
 * pickRandomItems([1, 3, 9], 2, (low) => low); // [1, 3]
 *
 * @param {Item[]} globalItemSet At least 2 items, no duplicates.
 * @param {number} count From 1 to one less than the size of the set.
 * @param {RandomInteger} randomInteger
 * @returns {Item[] | import("./verdict.js").Invalid}
 * @throws {Error} When the global set breaks its precondition.
 */
export function pickRandomItems(globalItemSet, count, randomInteger) {
  assertGlobalItemSet(globalItemSet);

  if (count < 1) {
    return invalid("count must be at least 1");
  }
  if (count >= globalItemSet.length) {
    return invalid("count must be smaller than the size of the set");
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
