// Judges one final answer with the engine's final-answer rules, so the most
// important module can be checked by hand and from Playwright.
import {
  InvalidFinalAnswer,
  evaluateFinalAnswer,
  resolveFinalAnswer,
} from "mystery-game-engine";

import { formatItems } from "./output.js";

/** @typedef {import("./commands.js").CommandContext} CommandContext */
/** @typedef {import("./arguments.js").CommandOptions} CommandOptions */

const PRECONDITION_FAILED_CODE = 1;

/**
 * @example
 * judgeFinalAnswer({ correct: [1, 3, 9], finalAnswer: [9, 1, 3] }, context);
 * // prints "Verdict: Correct" and "Outcome: Won"
 *
 * @param {CommandOptions} options Needs correct and finalAnswer.
 * @param {CommandContext} context
 * @returns {number | void} 1 when the correct collection breaks a precondition.
 * @throws {Error} When a list is missing.
 */
export function judgeFinalAnswer(
  { correct, finalAnswer },
  { terminal, debugLog },
) {
  if (correct === undefined || finalAnswer === undefined) {
    throw new Error("judge needs --correct and --final-answer");
  }
  terminal.print(`Correct collection: ${formatItems(correct)}`);
  terminal.print(`Final answer: ${formatItems(finalAnswer)}`);
  try {
    const verdict = evaluateFinalAnswer(correct, finalAnswer);
    const outcome = resolveFinalAnswer(correct, finalAnswer);
    debugLog("judge.result", { verdict, outcome });
    terminal.print(`Verdict: ${verdict}\nOutcome: ${outcome}`);
  } catch (error) {
    return reportRejection(error, terminal);
  }
}

/**
 * @param {unknown} error
 * @param {import("./commands.js").Terminal} terminal
 * @returns {number | void}
 * @throws {unknown} Anything that is not an engine rejection.
 */
function reportRejection(error, terminal) {
  if (error instanceof InvalidFinalAnswer) {
    terminal.print(`Invalid answer: ${error.reason}`);
    return;
  }
  // The engine's assert preconditions throw a plain Error; other error types
  // are bugs and must not be shown as a game result.
  if (error?.constructor !== Error) {
    throw error;
  }
  terminal.print(`Precondition failed: ${error.message}`);
  return PRECONDITION_FAILED_CODE;
}
