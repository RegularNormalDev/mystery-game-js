// Spec: prototype/deliverable1/interaction1/final-answer

/** @typedef {number} Item */
/** @typedef {"Correct" | "Incorrect"} Verdict */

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

/**
 * @param {Item[]} items
 * @returns {boolean}
 */
function hasDuplicate(items) {
  return new Set(items).size !== items.length;
}
