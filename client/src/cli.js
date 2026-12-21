// Runs the client: one command from the command line, or the interactive
// shell when no command is given.
import {
  parseCommandLine,
  splitLine,
} from "./shared/command-line/arguments.js";
import { runCommand } from "./commands.js";
import { createDebugLog } from "./shared/debug-log.js";
import { runMenuSession } from "./home-menu.js";
import { createKeyTerminal } from "./shared/terminal/key-terminal.js";
import { createLineTerminal } from "./shared/terminal/line-terminal.js";
import { createRandomSource } from "./shared/random-source.js";
import { text } from "./shared/texts.js";

/** @typedef {import("./commands.js").Terminal} Terminal */
/** @typedef {(line: string) => void} WriteLine */

const EXIT_WORDS = ["exit", "quit"];
const BACK_WORD = "back";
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
    writeError(`${text("shell.error", { message: error.message })}\n`);
    return USAGE_ERROR_CODE;
  }
}

/**
 * Reads commands until "exit", "quit" or the end of input, which leave the
 * program, or until "back" when the shell was opened from the menu. Errors
 * are shown and the shell stays open.
 *
 * @example
 * await runShell(terminal, (line) => process.stderr.write(line)); // "exit"
 *
 * @param {Terminal} terminal
 * @param {WriteLine} writeDebugLine
 * @param {{ fromMenu?: boolean }} [options] fromMenu: "back" returns to the menu.
 * @returns {Promise<"exit" | "back">} What the user asked for.
 */
export async function runShell(
  terminal,
  writeDebugLine,
  { fromMenu = false } = {},
) {
  terminal.print(shellBanner(fromMenu));
  for (;;) {
    const line = await terminal.ask(text("shell.prompt"));
    const leave = shellLeave(line, fromMenu);
    if (leave !== null) {
      return leave;
    }
    if (line.trim() !== "") {
      await runShellLine(line, terminal, writeDebugLine);
    }
  }
}

/**
 * @param {boolean} fromMenu
 * @returns {string}
 */
function shellBanner(fromMenu) {
  return text(fromMenu ? "shell.bannerFromMenu" : "shell.banner");
}

/**
 * @param {string | null} line Null at the end of input.
 * @param {boolean} fromMenu
 * @returns {"exit" | "back" | null} Null when the shell goes on.
 */
function shellLeave(line, fromMenu) {
  if (line === null || EXIT_WORDS.includes(line.trim())) {
    return "exit";
  }
  return fromMenu && line.trim() === BACK_WORD ? "back" : null;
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
    terminal.print(text("shell.error", { message: error.message }));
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

/**
 * Runs the program as started: the arrow-key menu for a person at a terminal,
 * the typed shell on a pipe, or one command. See client/CLAUDE.md, "Entry".
 *
 * @example
 * process.exitCode = await runProgram(process.argv.slice(2), { input: process.stdin, output: process.stdout, writeError });
 *
 * @param {string[]} words The arguments after the program name.
 * @param {{ input: import("./shared/terminal/key-queue.js").KeyInput, output: import("node:stream").Writable, writeError: WriteLine }} streams
 * @returns {Promise<number>} The process exit code.
 */
export async function runProgram(words, { input, output, writeError }) {
  const entry = chooseEntry(words, input.isTTY === true);
  const terminal = entry.keys
    ? createKeyTerminal(input, output)
    : createLineTerminal(input, output);
  try {
    if (entry.start === "menu") {
      await runMenuSession(terminal, menuSession(terminal, writeError));
    } else if (entry.start === "shell") {
      await runShell(terminal, writeError);
    } else {
      return await runOnce(words, terminal, writeError);
    }
    return 0;
  } finally {
    terminal.close();
  }
}

/**
 * @param {string[]} words
 * @param {boolean} atTerminal True when stdin is a terminal and not a pipe.
 * @returns {{ start: "menu" | "shell" | "command", keys: boolean }}
 *   A bad command line is left to runOnce, which reports it.
 */
function chooseEntry(words, atTerminal) {
  const { command, keys } = readEntryWords(words);
  if (words.length === 0) {
    return atTerminal
      ? { start: "menu", keys: true }
      : { start: "shell", keys: false };
  }
  if (command === "menu") {
    return { start: "menu", keys: true };
  }
  return { start: command === "shell" ? "shell" : "command", keys };
}

/**
 * @param {string[]} words
 * @returns {{ command: string, keys: boolean }}
 */
function readEntryWords(words) {
  try {
    const { command, options } = parseCommandLine(words);
    return { command, keys: options.keys };
  } catch {
    return { command: "", keys: false };
  }
}

/**
 * @param {import("./shared/terminal/key-terminal.js").KeyTerminal} terminal
 * @param {WriteLine} writeError Also receives the JSON debug lines.
 * @returns {import("./home-menu.js").MenuSession}
 */
function menuSession(terminal, writeError) {
  return {
    makeContext: (seed, _terminal, debug) => ({
      terminal,
      randomInteger: createRandomSource(seed),
      debugLog: createDebugLog(debug, writeError),
    }),
    runTypedShell: () => runShell(terminal, writeError, { fromMenu: true }),
  };
}
