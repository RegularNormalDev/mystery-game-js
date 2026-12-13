// Runs the client: one command from the command line, or the interactive
// shell when no command is given.
import { parseCommandLine, splitLine } from "./arguments.js";
import { runCommand } from "./commands.js";
import { createDebugLog } from "./debug-log.js";
import { createRandomSource } from "./random-source.js";

/** @typedef {import("./commands.js").Terminal} Terminal */
/** @typedef {(line: string) => void} WriteLine */

const SHELL_PROMPT = "mystery> ";
const EXIT_WORDS = ["exit", "quit"];
const USAGE_ERROR_CODE = 2;

/**
 * Runs one command and reports a usage error on the error stream.
 *
 * @example
 * await runOnce(["scenario", "--seed", "3"], terminal, writeError); // 0
 *
 * @param {string[]} words
 * @param {Terminal} terminal
 * @param {WriteLine} writeError Also receives the JSON debug lines.
 * @returns {Promise<number>} The process exit code.
 */
export async function runOnce(words, terminal, writeError) {
  try {
    return (await runWords(words, terminal, writeError)) ?? 0;
  } catch (error) {
    writeError(`Error: ${error.message}\n`);
    return USAGE_ERROR_CODE;
  }
}

/**
 * Reads commands until "exit", "quit" or the end of input. Errors are shown
 * and the shell stays open.
 *
 * @example
 * await runShell(terminal, (line) => process.stderr.write(line));
 *
 * @param {Terminal} terminal
 * @param {WriteLine} writeDebugLine
 * @returns {Promise<void>}
 */
export async function runShell(terminal, writeDebugLine) {
  terminal.print("Mystery game client. Type help for the commands.");
  for (;;) {
    const line = await terminal.ask(SHELL_PROMPT);
    if (line === null || EXIT_WORDS.includes(line.trim())) {
      return;
    }
    if (line.trim() === "") {
      continue;
    }
    await runShellLine(line, terminal, writeDebugLine);
  }
}

/**
 * @param {string} line
 * @param {Terminal} terminal
 * @param {WriteLine} writeDebugLine
 */
async function runShellLine(line, terminal, writeDebugLine) {
  try {
    await runWords(splitLine(line), terminal, writeDebugLine);
  } catch (error) {
    terminal.print(`Error: ${error.message}`);
  }
}

/**
 * @param {string[]} words
 * @param {Terminal} terminal
 * @param {WriteLine} writeDebugLine
 * @returns {Promise<number | void>}
 */
async function runWords(words, terminal, writeDebugLine) {
  const commandLine = parseCommandLine(words);
  const { seed, debug } = commandLine.options;
  return runCommand(commandLine, {
    terminal,
    randomInteger: createRandomSource(seed),
    debugLog: createDebugLog(debug, writeDebugLine),
  });
}
