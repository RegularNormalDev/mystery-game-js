// Spec: prototype/deliverable1/interaction5/final-answer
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

/**
 * An answer that cannot be judged. It is an error and not a game result, so it
 * changes no state and eliminates no one.
 */
export class InvalidFinalAnswer extends Error {
  /**
   * @example
   * new InvalidFinalAnswer("empty answer", [], 3).reason; // "empty answer"
   *
   * @param {string} reason
   * @param {Item[]} finalAnswer
   * @param {number} expectedSize
   */
  constructor(reason, finalAnswer, expectedSize) {
    const received = JSON.stringify(finalAnswer);
    super(
      `${reason}: expected ${expectedSize} distinct items, got ${received}`,
    );
    this.name = "InvalidFinalAnswer";
    this.reason = reason;
  }
}

/** The two results a valid final answer can have. */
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
 * @throws {InvalidFinalAnswer} When the answer is empty, repeats an item or has
 *   another size.
 */
export function evaluateFinalAnswer(correctCollection, finalAnswer) {
  assertCorrectCollection(correctCollection);

  assertValidAnswer(finalAnswer, correctCollection.length);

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
 * @throws {InvalidFinalAnswer} When the answer cannot be judged.
 */
export function resolveFinalAnswer(correctCollection, finalAnswer) {
  const verdict = evaluateFinalAnswer(correctCollection, finalAnswer);
  if (verdict === AnswerVerdict.Correct) {
    return AnswerOutcome.Won;
  }
  return AnswerOutcome.Lost;
}

/**
 * The automatic win: the last player remaining needs no answer. It applies
 * only after an elimination, never after a correct answer.
 *
 * @example
 * resolveLastRemaining(1); // "Won"
 *
 * @param {number} remainingCount At least 1.
 * @returns {Outcome} "Won" or "Undecided".
 * @throws {Error} With no player remaining, which a match never reaches.
 */
export function resolveLastRemaining(remainingCount) {
  if (remainingCount < 1) {
    throw new Error(
      `the remaining count must be at least 1: expected 1 or more players, got ${remainingCount}`,
    );
  }
  if (remainingCount === 1) {
    return AnswerOutcome.Won;
  }
  return AnswerOutcome.Undecided;
}

/**
 * @param {Item[]} finalAnswer
 * @param {number} expectedSize
 */
function assertValidAnswer(finalAnswer, expectedSize) {
  if (finalAnswer.length === 0) {
    throw new InvalidFinalAnswer("empty answer", finalAnswer, expectedSize);
  }
  if (hasDuplicate(finalAnswer)) {
    throw new InvalidFinalAnswer("duplicate item", finalAnswer, expectedSize);
  }
  // Strict size, so extra items never give a player an advantage (D1).
  if (finalAnswer.length !== expectedSize) {
    const reason = "size differs from the correct collection";
    throw new InvalidFinalAnswer(reason, finalAnswer, expectedSize);
  }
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
