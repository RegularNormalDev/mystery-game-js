// Plain-text formatting of guessing response results for the terminal.

import { formatItems, formatResult, table } from "../shared/output.js";
import { text } from "../shared/texts.js";

/**
 * @typedef {object} GuessingResponseSizes
 * @property {number} globalSize
 * @property {number} finalAnswerSetSize
 * @property {number} playerCount
 * @property {number} playerSetSize
 */
/**
 * What the engine's runScenario returns for the guessing response flow.
 *
 * @typedef {object} GuessingResponseResult
 * @property {"Completed" | "Invalid"} status
 * @property {string | null} reason
 * @property {{ subsets: { ownerPosition: number | null, items: number[] }[], remainingItemSet: number[] } | null} partition
 * @property {{ guess: number[], shownBy: number | null, shownItem: number | null } | null} outcome
 */

const GUESSING_RESPONSE_COLUMNS = [
  [text("columns.global"), 8],
  [text("columns.finalAnswerSet"), 18],
  [text("columns.players"), 9],
  [text("columns.playerSet"), 12],
  [text("columns.status"), 11],
  [text("columns.shownBy"), 10],
  [text("columns.item"), 6],
  [text("columns.reason"), 0],
];

/**
 * What is to be guessed, what each player holds and what was not dealt.
 *
 * @example
 * formatSets(partition); // ["Final Answer Set: 5", "Player 1 set: 3 7", ..., "Remaining Item Set: 2"]
 *
 * @param {GuessingResponseResult["partition"]} partition Its first subset is the
 *   Final Answer Set.
 * @returns {string[]}
 */
export function formatSets(partition) {
  const [finalAnswerSet, ...playerSets] = partition.subsets;
  const finalAnswer = text("finalAnswer.answerSet", {
    items: formatItems(finalAnswerSet.items),
  });
  const held = playerSets.map(({ ownerPosition, items }) =>
    text("guessingResponse.playerSet", {
      position: ownerPosition,
      items: formatItems(items),
    }),
  );
  const remaining = formatItems(partition.remainingItemSet);
  return [finalAnswer, ...held, text("play.remaining", { items: remaining })];
}

/**
 * @example
 * formatShown(2, 7); // "Shown: 7 by player 2"
 *
 * @param {number | null} shownBy Null when everyone skipped.
 * @param {number | null} shownItem
 * @returns {string}
 */
export function formatShown(shownBy, shownItem) {
  if (shownBy === null) {
    return text("guessingResponse.shownNothing");
  }
  return text("guessingResponse.shown", {
    item: shownItem,
    player: shownBy,
  });
}

/**
 * The lines of one guessing response scenario.
 *
 * @example
 * formatGuessingResponseResult({ status: "Invalid", reason: "guess must not be empty" });
 *
 * @param {GuessingResponseResult} result
 * @returns {string[]}
 */
export function formatGuessingResponseResult(result) {
  return formatResult(result, () => [
    ...formatSets(result.partition),
    text("result.guess", { items: formatItems(result.outcome.guess) }),
    formatShown(result.outcome.shownBy, result.outcome.shownItem),
  ]);
}

/**
 * A table with one row per guessing response scenario of a scale run.
 *
 * @example
 * formatGuessingResponseReport(sizes, results);
 *
 * @param {GuessingResponseSizes[]} sizes In the same order as the results.
 * @param {GuessingResponseResult[]} results
 * @returns {string[]} A header line, then one line per row.
 */
export function formatGuessingResponseReport(sizes, results) {
  const rows = results.map((result, index) => {
    const size = sizes[index];
    return [
      String(size.globalSize),
      String(size.finalAnswerSetSize),
      String(size.playerCount),
      String(size.playerSetSize),
      result.status,
      String(result.outcome?.shownBy ?? "-"),
      String(result.outcome?.shownItem ?? "-"),
      result.reason ?? "",
    ];
  });
  return table(GUESSING_RESPONSE_COLUMNS, rows);
}
