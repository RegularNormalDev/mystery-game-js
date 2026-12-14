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
/** @typedef {{ globalSize: number, finalAnswerSetSize: number, playerCount: number }} ScenarioSizes */
/**
 * @typedef {object} GuessingSizes
 * @property {number} globalSize
 * @property {number} playerCount
 * @property {number} playerSetSize
 * @property {number} guessSize
 */
/**
 * What the engine's runScenario returns for the guessing flow.
 *
 * @typedef {object} GuessingResult
 * @property {"Completed" | "Invalid"} status
 * @property {string | null} reason
 * @property {{ subsets: { ownerPosition: number, items: number[] }[], remainingItemSet: number[] } | null} partition
 * @property {number[] | null} guess
 * @property {number | null} shownBy
 * @property {number | null} shownItem
 */

const SCALE_COLUMNS = [
  ["global", 8],
  ["subset", 8],
  ["players", 9],
  ["status", 11],
  ["client", 12],
  ["winner", 8],
  ["reason", 0],
];

const GUESSING_COLUMNS = [
  ["global", 8],
  ["players", 9],
  ["set", 5],
  ["guess", 7],
  ["status", 11],
  ["shown by", 10],
  ["item", 6],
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
 * The lines of one guessing scenario: what each player holds, and who showed.
 *
 * @example
 * formatGuessingResult({ status: "Invalid", reason: "guess must not be empty" });
 *
 * @param {GuessingResult} result
 * @returns {string[]}
 */
export function formatGuessingResult(result) {
  if (result.reason !== null) {
    return [`Status: ${result.status}`, `Reason: ${result.reason}`];
  }
  const playerSets = result.partition.subsets.map(
    ({ ownerPosition, items }) =>
      `Player ${ownerPosition} set: ${formatItems(items)}`,
  );
  const shown =
    result.shownBy === null
      ? "Shown: nothing, every player skipped"
      : `Shown: ${result.shownItem} by player ${result.shownBy}`;
  return [
    `Status: ${result.status}`,
    ...playerSets,
    `Remaining: ${formatItems(result.partition.remainingItemSet)}`,
    `Guess: ${formatItems(result.guess)}`,
    shown,
  ];
}

/**
 * A table with one row per guessing scenario of a scale run.
 *
 * @example
 * formatGuessingReport(sizes, results);
 *
 * @param {GuessingSizes[]} sizes In the same order as the results.
 * @param {GuessingResult[]} results
 * @returns {string[]} A header line, then one line per row.
 */
export function formatGuessingReport(sizes, results) {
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
  return table(GUESSING_COLUMNS, rows);
}

/**
 * @param {[string, number][]} columns Title and width.
 * @param {string[][]} rows
 * @returns {string[]}
 */
function table(columns, rows) {
  const header = columns.map(([title]) => title);
  return [header, ...rows].map((cells) =>
    cells
      .map((cell, index) => cell.padEnd(columns[index][1]))
      .join("")
      .trimEnd(),
  );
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
