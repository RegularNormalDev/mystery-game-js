// The guessing response flow of the scenario and scale commands.
import {
  Flow,
  runGuessingResponseScale,
  runScenario,
} from "mystery-game-engine";

import { combinations } from "../shared/command-line/combinations.js";
import {
  formatGuessingResponseReport,
  formatGuessingResponseResult,
} from "./guessing-response-output.js";
import { clientResponseFor } from "./responses.js";
import { text } from "../shared/texts.js";

/** @typedef {import("../shared/command-line/arguments.js").CommandOptions} CommandOptions */
/** @typedef {import("../commands.js").CommandContext} CommandContext */

/**
 * @example
 * guessingResponseScenario(parseCommandLine(["scenario", "--flow", "guessing-response"]).options,
 *   context);
 *
 * @param {CommandOptions} options
 * @param {CommandContext} context
 */
export function guessingResponseScenario(options, context) {
  const config = scenarioConfig(options);
  const result = runScenario(config, context.randomInteger);
  context.debugLog("scenario.result", { result });
  context.terminal.print(
    [
      text("guessingResponse.scenario", {
        ...config,
        response: options.response,
      }),
      ...formatGuessingResponseResult(result),
    ].join("\n"),
  );
}

/**
 * @param {CommandOptions} options
 * @returns {object} What the engine's runScenario takes for this flow.
 */
function scenarioConfig(options) {
  return {
    flow: Flow.GuessingResponse,
    globalSize: options.global,
    playerCount: options.players,
    finalAnswerSetSize: options["final-answer-set"],
    playerSetSize: options["player-set"],
    clientResponseFor: clientResponseFor(options.response),
  };
}

/**
 * @example
 * guessingResponseScale(parseCommandLine(["scale", "--flow", "guessing-response"]).options,
 *   context);
 *
 * @param {CommandOptions} options Sizes are lists.
 * @param {CommandContext} context
 */
export function guessingResponseScale(options, context) {
  const sizes = combinations({
    globalSize: options.global,
    finalAnswerSetSize: options["final-answer-set"],
    playerCount: options.players,
    playerSetSize: options["player-set"],
  });
  const results = runGuessingResponseScale(
    options.global,
    options["final-answer-set"],
    options.players,
    options["player-set"],
    clientResponseFor(options.response),
    context.randomInteger,
  );
  context.debugLog("scale.result", { rows: results.length });
  context.terminal.print(
    formatGuessingResponseReport(sizes, results).join("\n"),
  );
}
