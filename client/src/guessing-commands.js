// The guessing response flow of the scenario and scale commands.
import {
  Flow,
  runGuessingResponseScale,
  runScenario,
} from "mystery-game-engine";

import { combinations } from "./combinations.js";
import { formatGuessingReport, formatGuessingResult } from "./output.js";
import { clientResponseFor } from "./responses.js";

/** @typedef {import("./arguments.js").CommandOptions} CommandOptions */
/** @typedef {import("./commands.js").CommandContext} CommandContext */

/**
 * @example
 * guessingScenario(parseCommandLine(["scenario", "--flow", "guessing"]).options,
 *   context);
 *
 * @param {CommandOptions} options
 * @param {CommandContext} context
 */
export function guessingScenario(options, context) {
  const config = {
    flow: Flow.GuessingResponse,
    globalSize: options.global,
    playerCount: options.players,
    playerSetSize: options["player-set"],
    guessSize: options.guess,
    clientResponseFor: clientResponseFor(options.response),
  };
  const result = runScenario(config, context.randomInteger);
  context.debugLog("scenario.result", { result });
  context.terminal.print(
    [
      `Scenario: guessing, global set ${config.globalSize}, players ${config.playerCount}, player set ${config.playerSetSize}, guess ${config.guessSize}, response ${options.response}`,
      ...formatGuessingResult(result),
    ].join("\n"),
  );
}

/**
 * @example
 * guessingScale(parseCommandLine(["scale", "--flow", "guessing"]).options,
 *   context);
 *
 * @param {CommandOptions} options Sizes are lists.
 * @param {CommandContext} context
 */
export function guessingScale(options, context) {
  const sizes = combinations({
    globalSize: options.global,
    playerCount: options.players,
    playerSetSize: options["player-set"],
    guessSize: options.guess,
  });
  const results = runGuessingResponseScale(
    options.global,
    options.players,
    options["player-set"],
    options.guess,
    clientResponseFor(options.response),
    context.randomInteger,
  );
  context.debugLog("scale.result", { rows: results.length });
  context.terminal.print(formatGuessingReport(sizes, results).join("\n"));
}
