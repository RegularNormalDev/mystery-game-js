// Reads the moves a person types in a match.
import { FinalAnswerAction, GuessAction } from "mystery-game-engine";

import { splitLine } from "../shared/command-line/arguments.js";
import { readItems, readResponse } from "../shared/round/read-items.js";

const KIND_BY_WORD = { guess: GuessAction, answer: FinalAnswerAction };

/**
 * @example
 * readAction("guess 1 2 3"); // { kind: GuessAction, move: [1, 2, 3] }
 *
 * @param {string} line
 * @returns {{ kind: object, move: number[] } | null} Null when it is neither a
 *   guess nor an answer with whole numbers.
 */
function readAction(line) {
  const [word = "", ...rest] = splitLine(line);
  const name = word.toLowerCase();
  if (!Object.hasOwn(KIND_BY_WORD, name)) {
    return null;
  }
  const move = readItems(rest.join(" "));
  return move === null ? null : { kind: KIND_BY_WORD[name], move };
}

/**
 * How to ask for each of the two moves of a match.
 *
 * @example
 * MOVE_INPUTS.response.read("skip"); // { type: "Skip" }
 */
export const MOVE_INPUTS = Object.freeze({
  action: {
    prompt: "match.actionPrompt",
    hint: "match.notAnAction",
    read: readAction,
  },
  response: {
    prompt: "guessingResponse.prompt",
    hint: "guessingResponse.notAnItem",
    read: readResponse,
  },
});
