// The final answer flow of the scenario and scale commands.
import { Flow, runFinalAnswerScale, runScenario } from "mystery-game-engine";

import { clientAnswerFor } from "./answers.js";
import { combinations } from "../shared/command-line/combinations.js";
import {
  formatScaleReport,
  formatScenarioResult,
} from "./final-answer-output.js";
import { text } from "../shared/texts.js";

/** @typedef {import("../shared/command-line/arguments.js").CommandOptions} CommandOptions */
/** @typedef {import("../commands.js").CommandContext} CommandContext */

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
      text("finalAnswer.scenario", { ...config, answer: options.answer }),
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
