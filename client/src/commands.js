// The client's commands. Each one calls the engine's public API; none of them
// holds a game rule.
import { Flow, runFinalAnswerScale, runScenario } from "mystery-game-engine";

import { clientAnswerFor } from "./answers.js";
import { combinations } from "./combinations.js";
import { guessingScale, guessingScenario } from "./guessing-commands.js";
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
  play      Play a final-answer match as player 1 against random opponents.
  scenario  Run one scenario with a ready-made client answer.
  scale     Run every combination of sizes (comma lists) and print a table.
  help      Show this help.
  exit      Leave the shell.

Options:
  --flow F        final-answer or guessing (default final-answer)
  --global N      Size of the global set (default 10)
  --players N     Number of players (default 4)
  --seed N        Repeat the same random draws
  --debug         Write JSON debug lines to stderr

Final answer flow:
  --subset N      Size of the Final Answer Set (default 3)
  --answer A      Client answer for scenario and scale:
                  correct, wrong, short, empty, duplicate (default correct)

Guessing flow (scenario and scale):
  --player-set N  Items each player holds (default 2)
  --guess N       Items in the guess (default 3)
  --response R    Client response: valid, skip, outside (default valid)`;

/** @type {Record<string, (options: CommandOptions, context: CommandContext) => Promise<void> | void>} */
const commands = {
  play: playCommand,
  scenario: byFlow({
    "final-answer": scenarioCommand,
    guessing: guessingScenario,
  }),
  scale: byFlow({ "final-answer": scaleCommand, guessing: guessingScale }),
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
 * @returns {Promise<void>}
 * @throws {Error} For an unknown command.
 */
export async function runCommand({ command, options }, context) {
  const runner = commands[command];
  if (!runner) {
    throw new Error(`unknown command "${command}": type help for the commands`);
  }
  context.debugLog("command.start", { command, options });
  await runner(options, context);
}

/**
 * Picks the runner of the flow the user chose.
 *
 * @param {Record<string, (options: CommandOptions, context: CommandContext) => void>} runners
 * @returns {(options: CommandOptions, context: CommandContext) => void}
 */
function byFlow(runners) {
  return (options, context) => {
    const runner = runners[options.flow];
    if (!runner) {
      const names = Object.keys(runners).join(", ");
      throw new Error(
        `unknown flow "${options.flow}": expected one of ${names}`,
      );
    }
    runner(options, context);
  };
}

/**
 * @param {CommandOptions} options
 * @param {CommandContext} context
 * @returns {Promise<void>}
 * @throws {Error} For a flow that cannot be played by hand.
 */
function playCommand(options, context) {
  if (options.flow !== "final-answer") {
    throw new Error(
      `play runs the final-answer flow only, got "${options.flow}"`,
    );
  }
  return playMatch(options, context);
}

/**
 * @param {CommandOptions} options
 * @param {CommandContext} context
 */
function scenarioCommand(options, { terminal, randomInteger, debugLog }) {
  const config = {
    flow: Flow.FinalAnswer,
    globalSize: options.global,
    finalAnswerSetSize: options.subset,
    playerCount: options.players,
    clientAnswerFor: clientAnswerFor(options.answer),
  };
  const result = runScenario(config, randomInteger);
  debugLog("scenario.result", { result });
  terminal.print(
    [
      `Scenario: global set ${config.globalSize}, final answer set ${config.finalAnswerSetSize}, players ${config.playerCount}, answer ${options.answer}`,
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
  const sizes = combinations({
    globalSize: options.global,
    finalAnswerSetSize: options.subset,
    playerCount: options.players,
  });
  const results = runFinalAnswerScale(
    options.global,
    options.subset,
    options.players,
    answer,
    randomInteger,
  );
  debugLog("scale.result", { rows: results.length });
  terminal.print(formatScaleReport(sizes, results).join("\n"));
}
