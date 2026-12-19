// Spec: prototype/deliverable3/interaction3/isolated-config
// Runs one flow per scenario, at different scales.
import { invalidResult } from "./isolated-config-common.js";
import { runFinalAnswerScenario } from "./isolated-config-final-answer.js";
import {
  runGuessScenario,
  runGuessingResponseScenario,
} from "./isolated-config-guess.js";

export {
  ScenarioStatus,
  buildGlobalItemSet,
} from "./isolated-config-common.js";
export { validateFinalAnswerConfig } from "./isolated-config-final-answer.js";
export {
  dealPlayerSets,
  dealSets,
  randomOpponentResponse,
  validateSetSizes,
} from "./isolated-config-guess.js";

/** @typedef {import("../shared/randomness.js").RandomInteger} RandomInteger */
/** @typedef {import("./isolated-config-common.js").ScenarioResult} ScenarioResult */
/** @typedef {import("./isolated-config-final-answer.js").ClientAnswer} ClientAnswer */
/** @typedef {import("./isolated-config-final-answer.js").FinalAnswerConfig} FinalAnswerConfig */
/** @typedef {import("./isolated-config-guess.js").ClientResponse} ClientResponse */
/** @typedef {import("./isolated-config-guess.js").ClientGuess} ClientGuess */
/** @typedef {import("./isolated-config-guess.js").GuessingResponseConfig} GuessingResponseConfig */
/** @typedef {import("./isolated-config-guess.js").GuessConfig} GuessConfig */

export const Flow = Object.freeze({
  FinalAnswer: "FinalAnswer",
  GuessingResponse: "GuessingResponse",
  Guess: "Guess",
});

const runners = new Map([
  [Flow.FinalAnswer, runFinalAnswerScenario],
  [Flow.GuessingResponse, runGuessingResponseScenario],
  [Flow.Guess, runGuessScenario],
]);

/**
 * Runs one scenario of the flow its config names.
 *
 * @example
 * const config = { flow: Flow.FinalAnswer, globalSize: 5, finalAnswerSetSize: 2,
 *   playerCount: 2, clientAnswerFor: (correct) => correct };
 * runScenario(config, (low) => low).winnerPosition; // 1
 *
 * @param {FinalAnswerConfig | GuessingResponseConfig | GuessConfig} config
 * @param {RandomInteger} randomInteger A fixed one makes the run repeatable.
 * @returns {ScenarioResult} Invalid configs and client moves included.
 */
export function runScenario(config, randomInteger) {
  const run = runners.get(config.flow);
  return run ? run(config, randomInteger) : invalidResult("unknown flow");
}

/**
 * Runs every combination of final answer sizes and player counts.
 *
 * @example
 * runFinalAnswerScale([5, 10], [2], [2, 4], (correct) => correct, (low) => low);
 *
 * @param {number[]} globalSizes
 * @param {number[]} finalAnswerSetSizes
 * @param {number[]} playerCounts
 * @param {ClientAnswer} clientAnswerFor
 * @param {RandomInteger} randomInteger
 * @returns {ScenarioResult[]} In the order of the lists, invalid rows kept.
 */
export function runFinalAnswerScale(
  globalSizes,
  finalAnswerSetSizes,
  playerCounts,
  clientAnswerFor,
  randomInteger,
) {
  const base = { flow: Flow.FinalAnswer, clientAnswerFor };
  const lists = {
    globalSize: globalSizes,
    finalAnswerSetSize: finalAnswerSetSizes,
    playerCount: playerCounts,
  };
  return runEveryCombination(base, lists, randomInteger);
}

/**
 * Runs every combination of sizes, the client responding to an automatic guess.
 *
 * @example
 * runGuessingResponseScale([10], [2], [3], [1, 2], client, (low) => low); // 2 rows
 *
 * @param {number[]} globalSizes
 * @param {number[]} finalAnswerSetSizes
 * @param {number[]} playerCounts
 * @param {number[]} playerSetSizes
 * @param {ClientResponse} clientResponseFor
 * @param {RandomInteger} randomInteger
 * @returns {ScenarioResult[]} In the order of the lists, invalid rows kept.
 */
export function runGuessingResponseScale(
  globalSizes,
  finalAnswerSetSizes,
  playerCounts,
  playerSetSizes,
  clientResponseFor,
  randomInteger,
) {
  const base = { flow: Flow.GuessingResponse, clientResponseFor };
  const lists = setSizeLists(
    globalSizes,
    finalAnswerSetSizes,
    playerCounts,
    playerSetSizes,
  );
  return runEveryCombination(base, lists, randomInteger);
}

/**
 * Runs every combination of sizes, the client making the guess.
 *
 * @example
 * runGuessScale([10], [2], [3], [1, 2], clientGuessFor, (low) => low); // 2 rows
 *
 * @param {number[]} globalSizes
 * @param {number[]} finalAnswerSetSizes
 * @param {number[]} playerCounts
 * @param {number[]} playerSetSizes
 * @param {ClientGuess} clientGuessFor
 * @param {RandomInteger} randomInteger
 * @returns {ScenarioResult[]} In the order of the lists, invalid rows kept.
 */
export function runGuessScale(
  globalSizes,
  finalAnswerSetSizes,
  playerCounts,
  playerSetSizes,
  clientGuessFor,
  randomInteger,
) {
  const base = { flow: Flow.Guess, clientGuessFor };
  const lists = setSizeLists(
    globalSizes,
    finalAnswerSetSizes,
    playerCounts,
    playerSetSizes,
  );
  return runEveryCombination(base, lists, randomInteger);
}

/**
 * @param {number[]} globalSize
 * @param {number[]} finalAnswerSetSize
 * @param {number[]} playerCount
 * @param {number[]} playerSetSize
 * @returns {Record<string, number[]>}
 */
function setSizeLists(
  globalSize,
  finalAnswerSetSize,
  playerCount,
  playerSetSize,
) {
  return { globalSize, finalAnswerSetSize, playerCount, playerSetSize };
}

/**
 * @param {object} base The settings every scenario shares.
 * @param {Record<string, number[]>} lists The values of each scaled setting.
 * @param {RandomInteger} randomInteger
 * @returns {ScenarioResult[]}
 */
function runEveryCombination(base, lists, randomInteger) {
  return combine(base, lists).map((config) =>
    runScenario(config, randomInteger),
  );
}

/**
 * @param {object} base The settings every scenario shares.
 * @param {Record<string, number[]>} lists The values of each scaled setting.
 * @returns {object[]} One config per combination, the last list varying first.
 */
function combine(base, lists) {
  return Object.entries(lists).reduce(
    (configs, [name, values]) =>
      configs.flatMap((config) =>
        values.map((value) => ({ ...config, [name]: value })),
      ),
    [base],
  );
}
