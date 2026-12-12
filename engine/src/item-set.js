/** @typedef {number} Item */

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
