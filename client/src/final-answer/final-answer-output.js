// Plain-text formatting of final answer results for the terminal.

import { formatResult, table } from "../shared/formatting.js";
import { text } from "../shared/texts.js";

/**
 * What the engine's runScenario returns.
 *
 * @typedef {object} ScenarioResult
 * @property {"Completed" | "Invalid"} status
 * @property {string | null} reason
 * @property {string | null} clientStatus
 * @property {number | null} winnerPosition
 */
/** @typedef {{ globalSize: number, finalAnswerSetSize: number, playerCount: number }} ScenarioSizes */
const SCALE_COLUMNS = [
  [text("columns.global"), 8],
  [text("columns.finalAnswerSet"), 18],
  [text("columns.players"), 9],
  [text("columns.status"), 11],
  [text("columns.client"), 12],
  [text("columns.winner"), 8],
  [text("columns.reason"), 0],
];

/**
 * The lines of one scenario result.
 *
 * @example
 * formatScenarioResult({ status: "Invalid", reason: "at least 2 players are needed",
 *   clientStatus: null, winnerPosition: null });
 * // ["Status: Invalid", "Reason: at least 2 players are needed"]
 *
 * @param {ScenarioResult} result
 * @returns {string[]}
 */
export function formatScenarioResult(result) {
  return formatResult(result, () => [
    text("finalAnswer.client", { clientStatus: result.clientStatus }),
    text("finalAnswer.winner", { position: result.winnerPosition }),
  ]);
}

/**
 * A table with one row per scenario of a scale run.
 *
 * @example
 * formatScaleReport([{ globalSize: 5, finalAnswerSetSize: 2, playerCount: 2 }], [result]);
 *
 * @param {ScenarioSizes[]} sizes In the same order as the results.
 * @param {ScenarioResult[]} results
 * @returns {string[]} A header line, then one line per row.
 */
export function formatScaleReport(sizes, results) {
  const rows = results.map((result, index) => scaleCells(sizes[index], result));
  return table(SCALE_COLUMNS, rows);
}

/**
 * @param {ScenarioSizes} size
 * @param {ScenarioResult} result
 * @returns {string[]}
 */
function scaleCells(size, result) {
  return [
    String(size.globalSize),
    String(size.finalAnswerSetSize),
    String(size.playerCount),
    result.status,
    result.clientStatus ?? "-",
    result.winnerPosition === null ? "-" : String(result.winnerPosition),
    result.reason ?? "",
  ];
}
