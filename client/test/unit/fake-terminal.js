// A terminal for tests: replies come from a list, printed lines are kept.
export class FakeTerminal {
  /** @type {string[]} */
  lines = [];
  /** @type {string[]} */
  prompts = [];
  #replies;

  /** @param {string[]} replies Answers to ask(), in order; then end of input. */
  constructor(replies = []) {
    this.#replies = [...replies];
  }

  /** @param {string} text */
  print(text) {
    this.lines.push(...text.split("\n"));
  }

  /**
   * @param {string} prompt
   * @returns {Promise<string | null>}
   */
  async ask(prompt) {
    this.prompts.push(prompt);
    return this.#replies.shift() ?? null;
  }
}
