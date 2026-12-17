// The client's commands. Each one calls the engine's public API; none of them
// holds a game rule.
import { runScale, runScenario } from "mystery-game-engine";

import { clientAnswerFor } from "./answers.js";
import { judgeFinalAnswer } from "./judge.js";
import { formatScaleReport, formatScenarioResult } from "./output.js";
import { playMatch } from "./play.js";

/** @typedef {import("./arguments.js").CommandLine} CommandLine */
/** @typedef {import("./arguments.js").CommandOptions} CommandOptions */
/** @typedef {import("./random-source.js").RandomInteger} RandomInteger */
/** @typedef {import("./debug-log.js").DebugLog} DebugLog */
/**
 * Where a command reads and writes.
 *
 * @typedef {object} Terminal
 * @property {(text: string) => void} print
 * @property {(prompt: string) => Promise<string | null>} ask Null at end of input.
 */
/**
 * @typedef {object} CommandContext
 * @property {Terminal} terminal
 * @property {RandomInteger} randomInteger
 * @property {DebugLog} debugLog
 */

export const HELP_TEXT = `Commands:
  play      Play a match as player 1 against random opponents.
  scenario  Run one scenario with a ready-made client answer.
  scale     Run every combination of sizes (comma lists) and print a table.
  judge     Judge one final answer against a correct collection.
  help      Show this help.
  exit      Leave the shell.

Options:
  --global N   Size of the global set (default 10)
  --subset N   Size of the correct collection (default 3)
  --players N  Number of players (default 4)
  --answer A   Client answer for scenario and scale:
               correct, wrong, short, empty, duplicate (default correct)
  --seed N     Repeat the same random draws
  --correct L       Correct collection for judge, such as 1,3,9
  --final-answer L  Final answer for judge; [] is the empty answer
  --debug      Write JSON debug lines to stderr`;

/** @type {Record<string, (options: CommandOptions, context: CommandContext) => Promise<number | void> | number | void>} */
const commands = {
  play: playMatch,
  scenario: scenarioCommand,
  scale: scaleCommand,
  judge: judgeFinalAnswer,
  help: (_options, { terminal }) => terminal.print(HELP_TEXT),
};

/**
 * Runs one parsed command.
 *
 * @example
 * await runCommand(parseCommandLine(["scenario", "--seed", "1"]), context);
 *
 * @param {CommandLine} commandLine
 * @param {CommandContext} context
 * @returns {Promise<number | void>} An exit code when the command sets one.
 * @throws {Error} For an unknown command.
 */
export async function runCommand({ command, options }, context) {
  const runner = commands[command];
  if (!runner) {
    throw new Error(`unknown command "${command}": type help for the commands`);
  }
  context.debugLog("command.start", { command, options });
  return runner(options, context);
}

/**
 * @param {CommandOptions} options
 * @param {CommandContext} context
 */
function scenarioCommand(options, { terminal, randomInteger, debugLog }) {
  const config = {
    globalSize: options.global,
    subsetSize: options.subset,
    playerCount: options.players,
    clientAnswerFor: clientAnswerFor(options.answer),
  };
  const result = runScenario(config, randomInteger);
  debugLog("scenario.result", { result });
  terminal.print(
    [
      `Scenario: global set ${config.globalSize}, correct collection ${config.subsetSize}, players ${config.playerCount}, answer ${options.answer}`,
      ...formatScenarioResult(result),
    ].join("\n"),
  );
}

/**
 * @param {CommandOptions} options Sizes are lists.
 * @param {CommandContext} context
 */
function scaleCommand(options, { terminal, randomInteger, debugLog }) {
  const answer = clientAnswerFor(options.answer);
  const results = runScale(
    options.global,
    options.subset,
    options.players,
    answer,
    randomInteger,
  );
  debugLog("scale.result", { rows: results.length });
  terminal.print(formatScaleReport(scaleSizes(options), results).join("\n"));
}

/**
 * The size of each row, in the order runScale reports them.
 *
 * @param {CommandOptions} options
 * @returns {import("./output.js").ScenarioSizes[]}
 */
function scaleSizes(options) {
  return options.global.flatMap((globalSize) =>
    options.subset.flatMap((subsetSize) =>
      options.players.map((playerCount) => ({
        globalSize,
        subsetSize,
        playerCount,
      })),
    ),
  );
}
