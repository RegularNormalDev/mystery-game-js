// Plain-text formatting of guessing response results for the terminal.

import { formatItems, formatResult, table } from "../shared/output.js";
import { text } from "../shared/texts.js";

/**
 * @typedef {object} GuessingResponseSizes
 * @property {number} globalSize
 * @property {number} playerCount
 * @property {number} playerSetSize
 * @property {number} guessSize
 */
/**
 * What the engine's runScenario returns for the guessing response flow.
 *
 * @typedef {object} GuessingResponseResult
 * @property {"Completed" | "Invalid"} status
 * @property {string | null} reason
 * @property {{ subsets: { ownerPosition: number, items: number[] }[], remainingItemSet: number[] } | null} partition
 * @property {number[] | null} guess
 * @property {number | null} shownBy
 * @property {number | null} shownItem
 */

const GUESSING_RESPONSE_COLUMNS = [
  [text("columns.global"), 8],
  [text("columns.players"), 9],
  [text("columns.playerSet"), 12],
  [text("columns.guess"), 7],
  [text("columns.status"), 11],
  [text("columns.shownBy"), 10],
  [text("columns.item"), 6],
  [text("columns.reason"), 0],
];

/**
 * What each player holds and what was not dealt.
 *
 * @example
 * formatPlayerSets(partition); // ["Player 1 set: 3 7", ..., "Remaining Item Set: 2"]
 *
 * @param {GuessingResponseResult["partition"]} partition
 * @returns {string[]}
 */
export function formatPlayerSets(partition) {
  const playerSets = partition.subsets.map(({ ownerPosition, items }) =>
    text("guessingResponse.playerSet", {
      position: ownerPosition,
      items: formatItems(items),
    }),
  );
  const remaining = formatItems(partition.remainingItemSet);
  return [
    ...playerSets,
    text("guessingResponse.remaining", { items: remaining }),
  ];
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
    ...formatPlayerSets(result.partition),
    text("result.guess", { items: formatItems(result.guess) }),
    formatShown(result.shownBy, result.shownItem),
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
      String(size.playerCount),
      String(size.playerSetSize),
      String(size.guessSize),
      result.status,
      String(result.shownBy ?? "-"),
      String(result.shownItem ?? "-"),
      result.reason ?? "",
    ];
  });
  return table(GUESSING_RESPONSE_COLUMNS, rows);
}
