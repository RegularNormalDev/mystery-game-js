// A terminal on Node streams. Lines are read in order from one iterator, so
// answers piped in by tests or the browser terminal are never lost.
import { createInterface } from "node:readline";

/** @typedef {import("../../commands.js").Terminal} Terminal */

/**
 * @example
 * const terminal = createLineTerminal(process.stdin, process.stdout);
 * const name = await terminal.ask("Name: ");
 *
 * @param {import("node:stream").Readable} input
 * @param {import("node:stream").Writable} output
 * @returns {Terminal & { close: () => void }}
 */
export function createLineTerminal(input, output) {
  const reader = createInterface({ input, crlfDelay: Infinity });
  const lines = reader[Symbol.asyncIterator]();
  return {
    print: (text) => output.write(`${text}\n`),
    ask: async (prompt) => {
      output.write(prompt);
      const next = await lines.next();
      return next.done ? null : next.value;
    },
    close: () => reader.close(),
  };
}
