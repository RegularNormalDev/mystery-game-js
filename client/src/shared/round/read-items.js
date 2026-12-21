// Reads the items and responses a person types.
import { ResponseType } from "mystery-game-engine";

import { splitLine } from "../command-line/arguments.js";

/**
 * @example
 * readItems("3, 1 9"); // [3, 1, 9]
 *
 * @param {string} line Separated by spaces or commas.
 * @returns {number[] | null} Null when a word is not a whole number.
 */
export function readItems(line) {
  const words = splitLine(line.replaceAll(",", " "));
  if (!words.every((word) => /^-?\d+$/.test(word))) {
    return null;
  }
  return words.map(Number);
}

/**
 * @example
 * readResponse("3"); // { type: "Show", item: 3 }
 *
 * @param {string} line
 * @returns {{ type: string, item?: number } | null} Null when it is neither an
 *   item nor "skip".
 */
export function readResponse(line) {
  const word = line.trim().toLowerCase();
  if (word === "skip") {
    return { type: ResponseType.Skip };
  }
  if (!/^-?\d+$/.test(word)) {
    return null;
  }
  return { type: ResponseType.Show, item: Number(word) };
}
