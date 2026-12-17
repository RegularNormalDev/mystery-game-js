// What a menu session gives a flow screen in tests: a seeded random source.
import { createRandomSource } from "../../src/shared/random-source.js";

/**
 * @param {number} seed
 * @param {import("../../src/shared/key-terminal.js").KeyTerminal} terminal
 * @returns {import("../../src/shared/commands.js").CommandContext}
 */
export function makeContext(seed, terminal) {
  return {
    terminal,
    randomInteger: createRandomSource(seed),
    debugLog: () => {},
  };
}
