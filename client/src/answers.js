// Ready-made client answers for scenarios. They build test inputs only: whether
// an answer is correct, wrong or invalid is decided by the engine.

/** @typedef {number} Item */
/** @typedef {(correctCollection: Item[]) => Item[]} ClientAnswer */

/** @type {Record<string, ClientAnswer>} */
const answerBuilders = {
  correct: (correctCollection) => [...correctCollection],
  wrong: (correctCollection) => [
    smallestMissingItem(correctCollection),
    ...correctCollection.slice(1),
  ],
  short: (correctCollection) => correctCollection.slice(1),
  empty: () => [],
  duplicate: (correctCollection) => [
    correctCollection[0],
    correctCollection[0],
    ...correctCollection.slice(2),
  ],
};

/** The answer names a user can pass with --answer. */
export const ANSWER_NAMES = Object.keys(answerBuilders);

/**
 * The client's answer for a scenario, by name.
 *
 * @example
 * clientAnswerFor("short")([4, 1, 7]); // [1, 7]
 *
 * @param {string} answerName One of ANSWER_NAMES.
 * @returns {ClientAnswer}
 * @throws {Error} For an unknown name.
 */
export function clientAnswerFor(answerName) {
  const builder = answerBuilders[answerName];
  if (!builder) {
    throw new Error(
      `unknown answer "${answerName}": expected one of ${ANSWER_NAMES.join(", ")}`,
    );
  }
  return builder;
}

/**
 * The global set is 1 to N and the collection is smaller than it, so the
 * smallest whole number missing from the collection is in the global set.
 *
 * @param {Item[]} correctCollection
 * @returns {Item}
 */
function smallestMissingItem(correctCollection) {
  let candidate = 1;
  while (correctCollection.includes(candidate)) {
    candidate += 1;
  }
  return candidate;
}
