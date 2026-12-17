// A key terminal for tests: keys and typed lines come from lists, and every
// rendered screen is kept so tests can read what the user would see.
import { FakeTerminal } from "./fake-terminal.js";

export class FakeKeyTerminal extends FakeTerminal {
  /** @type {string[][]} */
  frames = [];
  #keys;

  /**
   * @param {string[]} keys Keys for readKey(), in order; then end of input.
   * @param {string[]} replies Answers to ask(), in order.
   */
  constructor(keys = [], replies = []) {
    super(replies);
    this.#keys = [...keys];
  }

  /** @returns {Promise<string | null>} */
  async readKey() {
    return this.#keys.shift() ?? null;
  }

  /** @param {string[]} lines */
  render(lines) {
    this.frames.push(lines);
  }

  /** @returns {string[]} The screen the user sees now. */
  lastFrame() {
    return this.frames.at(-1) ?? [];
  }

  close() {}
}
