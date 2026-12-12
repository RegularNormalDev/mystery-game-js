// Plain-text formatting of engine results for the terminal.

/**
 * What the engine's runScenario returns.
 *
 * @typedef {object} ScenarioResult
 * @property {"Completed" | "Invalid"} status
 * @property {string | null} reason
 * @property {string | null} clientStatus
 * @property {number | null} winnerPosition
 */
/** @typedef {{ globalSize: number, subsetSize: number, playerCount: number }} ScenarioSizes */

const SCALE_COLUMNS = [
  ["global", 8],
  ["subset", 8],
  ["players", 9],
  ["status", 11],
  ["client", 12],
  ["winner", 8],
  ["reason", 0],
];

/**
 * @example
 * formatItems([3, 8, 9]); // "3 8 9"
 *
 * @param {number[]} items
 * @returns {string}
 */
export function formatItems(items) {
  return items.length === 0 ? "(none)" : items.join(" ");
}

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
  if (result.reason !== null) {
    return [`Status: ${result.status}`, `Reason: ${result.reason}`];
  }
  return [
    `Status: ${result.status}`,
    `Client (player 1): ${result.clientStatus}`,
    `Winner: player ${result.winnerPosition}`,
  ];
}

/**
 * A table with one row per scenario of a scale run.
 *
 * @example
 * formatScaleReport([{ globalSize: 5, subsetSize: 2, playerCount: 2 }], [result]);
 *
 * @param {ScenarioSizes[]} sizes In the same order as the results.
 * @param {ScenarioResult[]} results
 * @returns {string[]} A header line, then one line per row.
 */
export function formatScaleReport(sizes, results) {
  const header = tableRow(SCALE_COLUMNS.map(([title]) => title));
  const rows = results.map((result, index) =>
    tableRow(scaleCells(sizes[index], result)),
  );
  return [header, ...rows];
}

/**
 * @param {ScenarioSizes} size
 * @param {ScenarioResult} result
 * @returns {string[]}
 */
function scaleCells(size, result) {
  return [
    String(size.globalSize),
    String(size.subsetSize),
    String(size.playerCount),
    result.status,
    result.clientStatus ?? "-",
    result.winnerPosition === null ? "-" : String(result.winnerPosition),
    result.reason ?? "",
  ];
}

/**
 * @param {string[]} cells
 * @returns {string}
 */
function tableRow(cells) {
  return cells
    .map((cell, index) => cell.padEnd(SCALE_COLUMNS[index][1]))
    .join("")
    .trimEnd();
}
