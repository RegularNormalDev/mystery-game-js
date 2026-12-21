// Spec: prototype/deliverable3/interaction4/config/item-distribution
// Checks the set sizes, draws the Final Answer Set and gives each player a
// Player Set. A real match needs these rules too.
import {
  SubsetKind,
  createSubset,
  partitionItemSet,
} from "../shared/item-collection.js";
import { pickRandomItems } from "../shared/randomness.js";
import { firstBrokenRule, isInvalid } from "../shared/verdict.js";

/** @typedef {import("../shared/item-collection.js").Item} Item */
/** @typedef {import("../shared/item-collection.js").ItemSubset} ItemSubset */
/** @typedef {import("../shared/item-collection.js").Partition} Partition */
/** @typedef {import("../shared/randomness.js").RandomInteger} RandomInteger */
/** @typedef {import("../shared/verdict.js").Check} Check */
/** @typedef {import("../shared/verdict.js").Rule} Rule */
/**
 * @typedef {object} SetSizes
 * @property {number} globalSize
 * @property {number} playerCount
 * @property {number} finalAnswerSetSize Items in the Final Answer Set, and so in every guess.
 * @property {number} playerSetSize Items in each Player Set.
 */

/** @type {Rule[]} */
const commonRules = [
  [
    (sizes) => sizes.globalSize < 3,
    "global item set must have at least 3 items",
  ],
  [(sizes) => sizes.playerCount < 2, "at least 2 players are needed"],
  [
    (sizes) => sizes.finalAnswerSetSize < 1,
    "final answer set must not be empty",
  ],
];

/** @type {Rule[]} */
const playerSetRules = [
  [(sizes) => sizes.playerSetSize < 1, "player set must not be empty"],
  [
    (sizes) =>
      sizes.finalAnswerSetSize + sizes.playerCount * sizes.playerSetSize >
      sizes.globalSize,
    "not enough items for every set",
  ],
];

/**
 * What must be true even when there are no Player Sets.
 *
 * @example
 * validateCommonSizes({ globalSize: 2, playerCount: 2 }).status; // "Invalid"
 *
 * @param {Omit<SetSizes, "playerSetSize">} sizes
 * @returns {Check} With the first broken rule as the reason.
 */
export function validateCommonSizes(sizes) {
  return firstBrokenRule(sizes, commonRules);
}

/**
 * Says whether every set can get its items with these sizes.
 *
 * @example
 * validateSetSizes({ globalSize: 7, playerCount: 3, finalAnswerSetSize: 2,
 *   playerSetSize: 2 }).status; // "Invalid"
 *
 * @param {SetSizes} sizes
 * @returns {Check} With the first broken rule as the reason.
 */
export function validateSetSizes(sizes) {
  const common = validateCommonSizes(sizes);
  if (isInvalid(common)) {
    return common;
  }
  return firstBrokenRule(sizes, playerSetRules);
}

/**
 * Draws the Final Answer Set, then a Player Set for each player from what is
 * left.
 *
 * @example
 * distributeItems({ globalSize: 10, playerCount: 3, finalAnswerSetSize: 2,
 *   playerSetSize: 2 }, (low) => low); // 1 2, then 3 4, 5 6 and 7 8
 *
 * @param {SetSizes} sizes Valid ones.
 * @param {RandomInteger} randomInteger
 * @returns {Partition}
 * @throws {Error} When the sizes break a rule.
 */
export function distributeItems(sizes, randomInteger) {
  assertValidSizes(sizes);
  const globalItemSet = buildGlobalItemSet(sizes.globalSize);
  const finalAnswerSet = drawFinalAnswerSet(
    globalItemSet,
    sizes.finalAnswerSetSize,
    randomInteger,
  );
  const itemsLeft = globalItemSet.filter(
    (item) => !finalAnswerSet.items.includes(item),
  );
  const playerSets = distributePlayerSets(
    globalItemSet,
    itemsLeft,
    sizes.playerCount,
    sizes.playerSetSize,
    randomInteger,
  );
  // Never Invalid: the sizes are valid and the sets share no item.
  return partitionItemSet(globalItemSet, [finalAnswerSet, ...playerSets]);
}

/**
 * The Global Item Set: the numbers from 1 to its size.
 *
 * @example
 * buildGlobalItemSet(3); // [1, 2, 3]
 *
 * @param {number} globalSize At least 3.
 * @returns {Item[]}
 * @throws {Error} With a smaller size.
 */
export function buildGlobalItemSet(globalSize) {
  if (globalSize < 3) {
    throw new Error(
      `global item set must have at least 3 items: expected a size of 3 or more, got ${globalSize}`,
    );
  }
  return Array.from({ length: globalSize }, (_, index) => index + 1);
}

/**
 * Draws the items to be guessed.
 *
 * @example
 * drawFinalAnswerSet([1, 2, 3], 1, (low) => low).items; // [1]
 *
 * @param {Item[]} globalItemSet
 * @param {number} finalAnswerSetSize Smaller than the Global Item Set.
 * @param {RandomInteger} randomInteger
 * @returns {ItemSubset}
 */
export function drawFinalAnswerSet(
  globalItemSet,
  finalAnswerSetSize,
  randomInteger,
) {
  const items = pickRandomItems(
    globalItemSet,
    finalAnswerSetSize,
    randomInteger,
  );
  return createSubset(globalItemSet, SubsetKind.FinalAnswerSet, items);
}

/**
 * Draws every Player Set, so that no two share an item.
 *
 * @example
 * distributePlayerSets([1, 2, 3, 4, 5], [2, 3, 4, 5], 2, 2, (low) => low); // 2 3, then 4 5
 *
 * @param {Item[]} globalItemSet
 * @param {Item[]} itemsLeft What the Final Answer Set leaves.
 * @param {number} playerCount
 * @param {number} playerSetSize All sets together must fit in the items left.
 * @param {RandomInteger} randomInteger
 * @returns {ItemSubset[]} One Player Set per position.
 */
export function distributePlayerSets(
  globalItemSet,
  itemsLeft,
  playerCount,
  playerSetSize,
  randomInteger,
) {
  let pool = [...itemsLeft];
  return Array.from({ length: playerCount }, (_, index) => {
    const items = drawFrom(pool, playerSetSize, randomInteger);
    pool = pool.filter((item) => !items.includes(item));
    const kind = SubsetKind.PlayerSet;
    return createSubset(globalItemSet, kind, items, index + 1);
  });
}

/**
 * The last items are taken directly: randomness never draws a whole set.
 *
 * @param {Item[]} pool
 * @param {number} count At most the size of the pool.
 * @param {RandomInteger} randomInteger
 * @returns {Item[]}
 */
function drawFrom(pool, count, randomInteger) {
  if (count === pool.length) {
    return [...pool];
  }
  return pickRandomItems(pool, count, randomInteger);
}

/** @param {SetSizes} sizes */
function assertValidSizes(sizes) {
  const check = validateSetSizes(sizes);
  if (isInvalid(check)) {
    throw new Error(
      `${check.reason}: expected valid set sizes, got ${JSON.stringify(sizes)}`,
    );
  }
}
