// The client's commands. Each one calls the engine's public API; none of them
// holds a game rule.
import {
  finalAnswerScale,
  finalAnswerScenario,
} from "./final-answer-commands.js";
import {
  guessingResponseScale,
  guessingResponseScenario,
} from "./guessing-response-commands.js";
import { playFinalAnswerMatch } from "./play-final-answer.js";
import { playGuessingResponse } from "./play-guessing-response.js";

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
  play-final-answer       Guess the Final Answer Set as player 1.
  play-guessing-response  Respond to a guess as player 1.
  scenario                Run one scenario with a ready-made client move.
  scale                   Run every combination of sizes (comma lists).
  help                    Show this help.
  exit                    Leave the shell.

Options:
  --global N            Size of the Global Item Set (default 10)
  --players N           Number of players (default 4)
  --flow F              For scenario and scale: final-answer or
                        guessing-response (default final-answer)
  --seed N              Repeat the same random draws
  --debug               Write JSON debug lines to stderr

Final answer flow:
  --final-answer-set N  Size of the Final Answer Set (default 3)
  --answer A            Client answer for scenario and scale:
                        correct, wrong, short, empty, duplicate
                        (default correct)

Guessing response flow:
  --player-set N        Items each player holds (default 2)
  --guess N             Items in the guess (default 3)
  --response R          Client response for scenario and scale:
                        valid, skip, outside (default valid)`;

/** @type {Record<string, (options: CommandOptions, context: CommandContext) => Promise<void> | void>} */
const commands = {
  "play-final-answer": playFinalAnswerMatch,
  "play-guessing-response": playGuessingResponse,
  scenario: byFlow({
    "final-answer": finalAnswerScenario,
    "guessing-response": guessingResponseScenario,
  }),
  scale: byFlow({
    "final-answer": finalAnswerScale,
    "guessing-response": guessingResponseScale,
  }),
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
