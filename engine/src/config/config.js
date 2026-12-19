// Spec: prototype/deliverable3/interaction2/config
// Runs one flow per scenario, at different scales.
import { invalidResult } from "./config-common.js";
import { runFinalAnswerScenario } from "./config-final-answer.js";
import { runGuessingResponseScenario } from "./config-guessing-response.js";

export { ScenarioStatus, buildGlobalItemSet } from "./config-common.js";
export { validateFinalAnswerConfig } from "./config-final-answer.js";
export {
  dealPlayerSets,
  randomOpponentResponse,
  validateGuessingResponseConfig,
} from "./config-guessing-response.js";

/** @typedef {import("../shared/randomness.js").RandomInteger} RandomInteger */
/** @typedef {import("./config-common.js").ScenarioResult} ScenarioResult */
/** @typedef {import("./config-final-answer.js").ClientAnswer} ClientAnswer */
/** @typedef {import("./config-final-answer.js").FinalAnswerConfig} FinalAnswerConfig */
/** @typedef {import("./config-guessing-response.js").ClientResponse} ClientResponse */
/** @typedef {import("./config-guessing-response.js").GuessingResponseConfig} GuessingResponseConfig */

export const Flow = Object.freeze({
  FinalAnswer: "FinalAnswer",
  GuessingResponse: "GuessingResponse",
});

const runners = new Map([
  [Flow.FinalAnswer, runFinalAnswerScenario],
  [Flow.GuessingResponse, runGuessingResponseScenario],
]);

/**
 * Runs one scenario of the flow its config names.
 *
 * @example
 * const config = { flow: Flow.FinalAnswer, globalSize: 5, finalAnswerSetSize: 2,
 *   playerCount: 2, clientAnswerFor: (correct) => correct };
 * runScenario(config, (low) => low).winnerPosition; // 1
 *
 * @param {FinalAnswerConfig | GuessingResponseConfig} config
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
  return combine(base, lists).map((config) =>
    runScenario(config, randomInteger),
  );
}

/**
 * Runs every combination of guessing response sizes and player counts.
 *
 * @example
 * runGuessingResponseScale([10], [2, 3], [3], [1, 4], client, (low) => low); // 4 rows
 *
 * @param {number[]} globalSizes
 * @param {number[]} playerCounts
 * @param {number[]} playerSetSizes
 * @param {number[]} guessSizes
 * @param {ClientResponse} clientResponseFor
 * @param {RandomInteger} randomInteger
 * @returns {ScenarioResult[]} In the order of the lists, invalid rows kept.
 */
export function runGuessingResponseScale(
  globalSizes,
  playerCounts,
  playerSetSizes,
  guessSizes,
  clientResponseFor,
  randomInteger,
) {
  const base = { flow: Flow.GuessingResponse, clientResponseFor };
  const lists = {
    globalSize: globalSizes,
    playerCount: playerCounts,
    playerSetSize: playerSetSizes,
    guessSize: guessSizes,
  };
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
