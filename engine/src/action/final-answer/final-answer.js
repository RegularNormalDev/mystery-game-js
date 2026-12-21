// Spec: prototype/deliverable3/interaction4/final-answer
import { ActionOrigin } from "../action.js";
import {
  SubsetKind,
  findSubset,
  hasDuplicate,
} from "../../shared/item-collection.js";

/** @typedef {import("../../shared/item-collection.js").Item} Item */
/** @typedef {import("../../shared/item-collection.js").Partition} Partition */
/** @typedef {"Correct" | "Incorrect"} Correctness */
/** @typedef {"Won" | "Lost" | "Undecided"} Outcome */

/** Giving a Final Answer: a main action that requires nothing next. */
export const FinalAnswerAction = Object.freeze({
  origin: ActionOrigin.Main,
  requires: null,
});

/** What a final answer, or being the last one left, means for a player. */
export const FinalAnswerOutcome = Object.freeze({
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
export const FinalAnswerCorrectness = Object.freeze({
  Correct: "Correct",
  Incorrect: "Incorrect",
});

/**
 * Judges a player's single final answer: it must hold exactly the items of the
 * Final Answer Set, in any order. It changes no state.
 *
 * @example
 * evaluateFinalAnswer(partition, [9, 1, 3]); // "Correct" when the set is 1 3 9
 *
 * @param {Partition} partition Its Final Answer Set is what is judged against.
 * @param {Item[]} finalAnswer
 * @returns {Correctness}
 * @throws {Error} When the partition has no Final Answer Set.
 * @throws {InvalidFinalAnswer} When the answer is empty, repeats an item, has
 *   an unknown item or has another size.
 */
export function evaluateFinalAnswer(partition, finalAnswer) {
  const finalAnswerSet = findSubset(partition, SubsetKind.FinalAnswerSet);
  assertFinalAnswerSet(finalAnswerSet, partition);

  const { items } = finalAnswerSet;
  assertValidAnswer(finalAnswer, partition.globalItemSet, items.length);

  const answered = new Set(finalAnswer);
  if (!items.every((item) => answered.has(item))) {
    return FinalAnswerCorrectness.Incorrect;
  }
  return FinalAnswerCorrectness.Correct;
}

/**
 * The win and lose rule of one answer. It knows nothing about players or turns.
 *
 * @example
 * outcomeOfFinalAnswer(partition, [1, 3, 2]); // "Lost" when the set is 1 3 9
 *
 * @param {Partition} partition
 * @param {Item[]} finalAnswer
 * @returns {Outcome} "Won" or "Lost".
 * @throws {InvalidFinalAnswer} When the answer cannot be judged.
 */
export function outcomeOfFinalAnswer(partition, finalAnswer) {
  const correctness = evaluateFinalAnswer(partition, finalAnswer);
  if (correctness === FinalAnswerCorrectness.Correct) {
    return FinalAnswerOutcome.Won;
  }
  return FinalAnswerOutcome.Lost;
}

/**
 * The automatic win: the last player remaining needs no answer. It applies
 * only after an elimination, never after a correct answer.
 *
 * @example
 * outcomeForRemainingPlayers(1); // "Won"
 *
 * @param {number} remainingPlayerCount At least 1.
 * @returns {Outcome} "Won" or "Undecided".
 * @throws {Error} With no player remaining, which a match never reaches.
 */
export function outcomeForRemainingPlayers(remainingPlayerCount) {
  if (remainingPlayerCount < 1) {
    throw new Error(
      `the remaining count must be at least 1: expected 1 or more players, got ${remainingPlayerCount}`,
    );
  }
  if (remainingPlayerCount === 1) {
    return FinalAnswerOutcome.Won;
  }
  return FinalAnswerOutcome.Undecided;
}

/**
 * @param {Item[]} finalAnswer
 * @param {Item[]} globalItemSet
 * @param {number} expectedSize
 */
function assertValidAnswer(finalAnswer, globalItemSet, expectedSize) {
  const reason = answerFault(finalAnswer, globalItemSet, expectedSize);
  if (reason !== null) {
    throw new InvalidFinalAnswer(reason, finalAnswer, expectedSize);
  }
}

/**
 * @param {Item[]} finalAnswer
 * @param {Item[]} globalItemSet
 * @param {number} expectedSize
 * @returns {string | null} The first rule the answer breaks.
 */
function answerFault(finalAnswer, globalItemSet, expectedSize) {
  if (finalAnswer.length === 0) {
    return "empty answer";
  }
  if (hasDuplicate(finalAnswer)) {
    return "duplicate item";
  }
  if (!finalAnswer.every((item) => globalItemSet.includes(item))) {
    return "item is not in the global item set";
  }
  // Strict size, so extra items never give a player an advantage (D1).
  if (finalAnswer.length !== expectedSize) {
    return "size differs from the Final Answer Set";
  }
  return null;
}

/**
 * @param {object | null} finalAnswerSet
 * @param {Partition} partition
 */
function assertFinalAnswerSet(finalAnswerSet, partition) {
  if (finalAnswerSet !== null) {
    return;
  }
  const received = JSON.stringify(partition.subsets);
  throw new Error(
    `the partition has no Final Answer Set: expected a FinalAnswerSet subset, got ${received}`,
  );
}
