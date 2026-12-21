// Plain-text formatting of guessing response results for the terminal.

import { formatSets, formatShown } from "../shared/round/guess-round.js";
import { formatItems, formatResult, table } from "../shared/formatting.js";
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
