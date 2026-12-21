// Ready-made client answers for scenarios. They build test inputs only: whether
// an answer is correct, incorrect or invalid is decided by the engine.
import { ownValue } from "../shared/own-value.js";
import { text } from "../shared/texts.js";

/** @typedef {number} Item */
/** @typedef {(finalAnswerSet: Item[]) => Item[]} ClientAnswer */

/** @type {Record<string, ClientAnswer>} */
const answerBuilders = {
  correct: (finalAnswerSet) => [...finalAnswerSet],
  incorrect: (finalAnswerSet) => [
    smallestMissingItem(finalAnswerSet),
    ...finalAnswerSet.slice(1),
  ],
  short: (finalAnswerSet) => finalAnswerSet.slice(1),
  empty: () => [],
  duplicate: (finalAnswerSet) => [
    finalAnswerSet[0],
    finalAnswerSet[0],
    ...finalAnswerSet.slice(2),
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
  const builder = ownValue(answerBuilders, answerName);
  if (!builder) {
    throw new Error(
      text("errors.unknownAnswer", {
        name: answerName,
        names: ANSWER_NAMES.join(", "),
      }),
    );
  }
  return builder;
}

/**
 * The Global Item Set is 1 to N and the Final Answer Set is smaller than it, so the
 * smallest whole number missing from the Final Answer Set is in the Global Item Set.
 *
 * @param {Item[]} finalAnswerSet
 * @returns {Item}
 */
function smallestMissingItem(finalAnswerSet) {
  let candidate = 1;
  while (finalAnswerSet.includes(candidate)) {
    candidate += 1;
  }
  return candidate;
}
