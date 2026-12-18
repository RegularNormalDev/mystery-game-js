// Judges one final answer with the engine's final-answer rules, so the most
// important module can be checked by hand and from Playwright.
import {
  InvalidFinalAnswer,
  ScenarioStatus,
  SubsetKind,
  buildGlobalItemSet,
  createSubset,
  evaluateFinalAnswer,
  outcomeOfFinalAnswer,
  partitionItemSet,
} from "mystery-game-engine";

import { formatItems } from "../shared/output.js";
import { text } from "../shared/texts.js";

/** @typedef {import("../shared/commands.js").CommandContext} CommandContext */
/** @typedef {import("../shared/arguments.js").CommandOptions} CommandOptions */

const REJECTED_CODE = 1;

/**
 * Builds the partition from the Global Item Set and the items of the Final
 * Answer Set, then asks the engine for the verdict and the outcome.
 *
 * @example
 * judgeFinalAnswer({ global: 9, correct: [1, 3, 9], finalAnswer: [9, 1, 3] }, context);
 * // prints "Verdict: Correct" and "Outcome: Won"
 *
 * @param {CommandOptions} options Needs global, correct and finalAnswer.
 * @param {CommandContext} context
 * @returns {number | void} 1 when the engine rejects the Final Answer Set or
 *   breaks a precondition.
 * @throws {Error} When a list is missing.
 */
export function judgeFinalAnswer(options, context) {
  const { global, correct, finalAnswer } = options;
  const { terminal } = context;
  if (correct === undefined || finalAnswer === undefined) {
    throw new Error(text("errors.judgeNeedsLists"));
  }
  terminal.print(text("judge.finalAnswerSet", { items: formatItems(correct) }));
  terminal.print(
    text("judge.finalAnswer", { items: formatItems(finalAnswer) }),
  );
  try {
    return judgeInPartition(global, correct, finalAnswer, context);
  } catch (error) {
    return reportRejection(error, terminal);
  }
}

/**
 * @param {number | number[]} global
 * @param {number[]} correct
 * @param {number[]} finalAnswer
 * @param {CommandContext} context
 * @returns {number | void}
 */
function judgeInPartition(global, correct, finalAnswer, context) {
  const { terminal, debugLog } = context;
  const partition = partitionWithFinalAnswerSet(global, correct);
  if (partition.status === ScenarioStatus.Invalid) {
    terminal.print(text("judge.cannotJudge", { reason: partition.reason }));
    return REJECTED_CODE;
  }
  const verdict = evaluateFinalAnswer(partition, finalAnswer);
  const outcome = outcomeOfFinalAnswer(partition, finalAnswer);
  debugLog("judge.result", { verdict, outcome });
  terminal.print(text("judge.result", { verdict, outcome }));
}

/**
 * @param {number | number[]} global
 * @param {number[]} correct
 * @returns {object} The partition, or what the engine says is invalid.
 * @throws {Error} When the Global Item Set breaks its precondition.
 */
function partitionWithFinalAnswerSet(global, correct) {
  const globalItemSet = buildGlobalItemSet(global);
  const subset = createSubset(
    globalItemSet,
    SubsetKind.FinalAnswerSet,
    correct,
  );
  if (subset.status === ScenarioStatus.Invalid) {
    return subset;
  }
  return partitionItemSet(globalItemSet, [subset]);
}

/**
 * @param {unknown} error
 * @param {import("../shared/commands.js").Terminal} terminal
 * @returns {number | void}
 * @throws {unknown} Anything that is not an engine rejection.
 */
function reportRejection(error, terminal) {
  if (error instanceof InvalidFinalAnswer) {
    terminal.print(text("judge.invalid", { reason: error.reason }));
    return;
  }
  // The engine's assert preconditions throw a plain Error; other error types
  // are bugs and must not be shown as a game result.
  if (error?.constructor !== Error) {
    throw error;
  }
  terminal.print(text("result.precondition", { message: error.message }));
  return REJECTED_CODE;
}
