// A terminal that reads single keys, for menus. It echoes what it reads,
// because neither a raw terminal nor the browser's pipe does it for us.
import { createKeyQueue } from "./key-queue.js";

/** @typedef {import("./key-reader.js").Key} Key */
/** @typedef {import("./key-queue.js").KeyInput} KeyInput */
/**
 * @typedef {object} KeyTerminal
 * @property {(text: string) => void} print
 * @property {(prompt: string) => Promise<string | null>} ask Null at end of input or Ctrl+C.
 * @property {() => Promise<Key | null>} readKey Null at end of input.
 * @property {(lines: string[]) => void} render Replaces the screen drawn by the last render.
 * @property {() => void} close Gives the keyboard back to the shell.
 */

const ERASE_LAST_CHARACTER = "\b \b";
const DEFAULT_COLUMNS = 80;

/**
 * @example
 * const terminal = createKeyTerminal(process.stdin, process.stdout);
 * terminal.render(["> Play", "  Exit"]);
 * const key = await terminal.readKey(); // "down"
 *
 * @param {KeyInput} input
 * @param {import("node:stream").Writable} output
 * @returns {KeyTerminal}
 */
export function createKeyTerminal(input, output) {
  const keys = createKeyQueue(input);
  const screen = createScreen(output);
  return {
    print: screen.print,
    ask: (prompt) => {
      screen.leave();
      output.write(prompt);
      return readLine(keys.next, output);
    },
    readKey: keys.next,
    render: screen.render,
    close: keys.close,
  };
}

/**
 * Remembers how tall the last render was, so the next one can replace it.
 *
 * @param {import("node:stream").Writable} output
 * @returns {{ print: (text: string) => void, render: (lines: string[]) => void, leave: () => void }}
 */
function createScreen(output) {
  let height = 0;
  return {
    print: (text) => {
      height = 0;
      output.write(`${text}\n`);
    },
    render: (lines) => {
      const erase = height === 0 ? "" : `\u001b[${height}A\r\u001b[J`;
      output.write(`${erase}${lines.join("\n")}\n`);
      height = countRows(lines, output.columns ?? DEFAULT_COLUMNS);
    },
    leave: () => {
      height = 0;
    },
  };
}

/**
 * A line longer than the terminal is wrapped onto more rows.
 *
 * @param {string[]} lines
 * @param {number} columns
 * @returns {number} The rows the lines take on screen.
 */
function countRows(lines, columns) {
  return lines.reduce(
    (rows, line) => rows + Math.max(1, Math.ceil(line.length / columns)),
    0,
  );
}

/**
 * @param {() => Promise<Key | null>} nextKey
 * @param {import("node:stream").Writable} output
 * @returns {Promise<string | null>}
 */
async function readLine(nextKey, output) {
  let line = "";
  for (;;) {
    const key = await nextKey();
    if (key === null || key === "interrupt") {
      return null;
    }
    if (key === "enter") {
      output.write("\n");
      return line;
    }
    line = editLine(line, key, output);
  }
}

/**
 * @param {string} line
 * @param {Key} key
 * @param {import("node:stream").Writable} output
 * @returns {string} The line after the key.
 */
function editLine(line, key, output) {
  if (key === "backspace" && line !== "") {
    output.write(ERASE_LAST_CHARACTER);
    return line.slice(0, -1);
  }
  if (key.length === 1) {
    output.write(key);
    return line + key;
  }
  return line;
}
