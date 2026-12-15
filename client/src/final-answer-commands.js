// The final answer flow of the scenario and scale commands.
import { Flow, runFinalAnswerScale, runScenario } from "mystery-game-engine";

import { clientAnswerFor } from "./answers.js";
import { combinations } from "./combinations.js";
import { formatScaleReport, formatScenarioResult } from "./output.js";

/** @typedef {import("./arguments.js").CommandOptions} CommandOptions */
/** @typedef {import("./commands.js").CommandContext} CommandContext */

/**
 * @example
 * finalAnswerScenario(parseCommandLine(["scenario"]).options, context);
 *
 * @param {CommandOptions} options
 * @param {CommandContext} context
 */
export function finalAnswerScenario(options, context) {
  const config = {
    flow: Flow.FinalAnswer,
    globalSize: options.global,
    finalAnswerSetSize: options["final-answer-set"],
    playerCount: options.players,
    clientAnswerFor: clientAnswerFor(options.answer),
  };
  const result = runScenario(config, context.randomInteger);
  context.debugLog("scenario.result", { result });
  context.terminal.print(
    [
      `Scenario: final-answer, Global Item Set ${config.globalSize}, final answer set ${config.finalAnswerSetSize}, players ${config.playerCount}, answer ${options.answer}`,
      ...formatScenarioResult(result),
    ].join("\n"),
  );
}

/**
 * @example
 * finalAnswerScale(parseCommandLine(["scale"]).options, context);
 *
 * @param {CommandOptions} options Sizes are lists.
 * @param {CommandContext} context
 */
export function finalAnswerScale(options, context) {
  const sizes = combinations({
    globalSize: options.global,
    finalAnswerSetSize: options["final-answer-set"],
    playerCount: options.players,
  });
  const results = runFinalAnswerScale(
    options.global,
    options["final-answer-set"],
    options.players,
    clientAnswerFor(options.answer),
    context.randomInteger,
  );
  context.debugLog("scale.result", { rows: results.length });
  context.terminal.print(formatScaleReport(sizes, results).join("\n"));
}
