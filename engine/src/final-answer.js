// Spec: prototype/deliverable1/interaction3/final-answer
import { hasDuplicate } from "./item-set.js";

/** @typedef {import("./item-set.js").Item} Item */
/** @typedef {"Correct" | "Incorrect"} Verdict */
/** @typedef {"Won" | "Lost" | "Undecided"} Outcome */

/** What a final answer, or being the last one left, means for a player. */
export const AnswerOutcome = Object.freeze({
  Won: "Won",
  Lost: "Lost",
  Undecided: "Undecided",
});

/** The two results a final answer can have. */
export const AnswerVerdict = Object.freeze({
  Correct: "Correct",
  Incorrect: "Incorrect",
});

/**
 * Judges a player's single final answer: it must hold exactly the items of the
 * correct collection, in any order. It changes no state.
 *
 * @example
 * evaluateFinalAnswer([1, 3, 9], [9, 1, 3]); // "Correct"
 *
 * @param {Item[]} correctCollection Never empty, no duplicates.
 * @param {Item[]} finalAnswer
 * @returns {Verdict}
 * @throws {Error} When the correct collection breaks its precondition.
 */
export function evaluateFinalAnswer(correctCollection, finalAnswer) {
  assertCorrectCollection(correctCollection);

  // Strict size, so extra items never give a player an advantage (D1).
  if (finalAnswer.length !== correctCollection.length) {
    return AnswerVerdict.Incorrect;
  }
  // Implied by the two other checks, but stated to keep rule D2 readable.
  if (hasDuplicate(finalAnswer)) {
    return AnswerVerdict.Incorrect;
  }
  const answered = new Set(finalAnswer);
  if (!correctCollection.every((item) => answered.has(item))) {
    return AnswerVerdict.Incorrect;
  }
  return AnswerVerdict.Correct;
}

/**
 * The win and lose rule of one answer. It knows nothing about players or turns.
 *
 * @example
 * resolveFinalAnswer([1, 3, 9], [1, 3]); // "Lost"
 *
 * @param {Item[]} correctCollection
 * @param {Item[]} finalAnswer
 * @returns {Outcome} "Won" or "Lost".
 */
export function resolveFinalAnswer(correctCollection, finalAnswer) {
  const verdict = evaluateFinalAnswer(correctCollection, finalAnswer);
  if (verdict === AnswerVerdict.Correct) {
    return AnswerOutcome.Won;
  }
  return AnswerOutcome.Lost;
}

/**
 * The automatic win: the last player remaining needs no answer.
 *
 * @example
 * resolveLastRemaining(1); // "Won"
 *
 * @param {number} remainingCount
 * @returns {Outcome} "Won" or "Undecided".
 */
export function resolveLastRemaining(remainingCount) {
  if (remainingCount === 1) {
    return AnswerOutcome.Won;
  }
  return AnswerOutcome.Undecided;
}

/** @param {Item[]} correctCollection */
function assertCorrectCollection(correctCollection) {
  if (correctCollection.length === 0) {
    rejectCorrectCollection("must not be empty", correctCollection);
  }
  if (hasDuplicate(correctCollection)) {
    rejectCorrectCollection("must not contain duplicates", correctCollection);
  }
}

/**
 * @param {string} reason
 * @param {Item[]} correctCollection
 * @returns {never}
 */
function rejectCorrectCollection(reason, correctCollection) {
  const received = JSON.stringify(correctCollection);
  throw new Error(
    `the correct collection ${reason}: expected one or more distinct items, got ${received}`,
  );
}
