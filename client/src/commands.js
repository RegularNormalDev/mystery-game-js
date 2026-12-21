// The client's commands. Each one calls the engine's public API; none of them
// holds a game rule.
import {
  finalAnswerScale,
  finalAnswerScenario,
} from "./final-answer/final-answer-commands.js";
import {
  guessingResponseScale,
  guessingResponseScenario,
} from "./guessing-response/guessing-response-commands.js";
import { playMatch } from "./match/play-match.js";
import { playGuess } from "./guess/play-guess.js";
import { judgeFinalAnswer } from "./final-answer/judge.js";
import { playFinalAnswerMatch } from "./final-answer/play-final-answer.js";
import { partitionItems } from "./item-collection/partition.js";
import { playGuessingResponse } from "./guessing-response/play-guessing-response.js";
import { respondToGuess } from "./guessing-response/respond.js";
import { ownValue } from "./shared/own-value.js";
import { text } from "./shared/texts.js";

/** @typedef {import("./shared/command-line/arguments.js").CommandLine} CommandLine */
/** @typedef {import("./shared/command-line/arguments.js").CommandOptions} CommandOptions */
/** @typedef {import("./shared/random-source.js").RandomInteger} RandomInteger */
/** @typedef {import("./shared/debug-log.js").DebugLog} DebugLog */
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

/** @type {Record<string, (options: CommandOptions, context: CommandContext) => Promise<number | void> | number | void>} */
const commands = {
  "play-final-answer": playFinalAnswerMatch,
  "play-guessing-response": playGuessingResponse,
  "play-guess": playGuess,
  "play-match": playMatch,
  scenario: byFlow({
    "final-answer": finalAnswerScenario,
    "guessing-response": guessingResponseScenario,
  }),
  scale: byFlow({
    "final-answer": finalAnswerScale,
    "guessing-response": guessingResponseScale,
  }),
  judge: judgeFinalAnswer,
  respond: respondToGuess,
  partition: partitionItems,
  help: (_options, { terminal }) => {
    terminal.print(text("help"));
  },
};

/**
 * Runs one parsed command.
 *
 * @example
 * await runCommand(parseCommandLine(["scenario", "--seed", "1"]), context);
 *
 * @param {CommandLine} commandLine
 * @param {CommandContext} context
 * @returns {Promise<number | void>} An exit code when the command asks for one.
 * @throws {Error} For an unknown command.
 */
export async function runCommand({ command, options }, context) {
  const runner = ownValue(commands, command);
  if (!runner) {
    throw new Error(text("errors.unknownCommand", { command }));
  }
  context.debugLog("command.start", { command, options });
  return runner(options, context);
}

/**
 * Picks the runner of the flow the user chose.
 *
 * @param {Record<string, (options: CommandOptions, context: CommandContext) => void>} runners
 * @returns {(options: CommandOptions, context: CommandContext) => void}
 */
function byFlow(runners) {
  return (options, context) => {
    const runner = ownValue(runners, options.flow);
    if (!runner) {
      const names = Object.keys(runners).join(", ");
      throw new Error(
        text("errors.unknownFlow", { flow: options.flow, names }),
      );
    }
    runner(options, context);
  };
}
