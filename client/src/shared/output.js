// Plain-text formatting shared by both flows.
import { text } from "./texts.js";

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
 * The lines of a result: its status, then the reason when it is invalid, or
 * the lines of a completed one.
 *
 * @example
 * formatResult({ status: "Invalid", reason: "empty answer" }, () => []);
 * // ["Status: Invalid", "Reason: empty answer"]
 *
 * @param {{ status: string, reason: string | null }} result
 * @param {() => string[]} completedLines Asked for only when the result has no reason.
 * @returns {string[]}
 */
export function formatResult(result, completedLines) {
  const status = text("result.status", { status: result.status });
  if (result.reason !== null) {
    return [status, text("result.reason", { reason: result.reason })];
  }
  return [status, ...completedLines()];
}

/**
 * @param {[string, number][]} columns Title and width.
 * @param {string[][]} rows
 * @returns {string[]}
 */
export function table(columns, rows) {
  const header = columns.map(([title]) => title);
  return [header, ...rows].map((cells) =>
    cells
      .map((cell, index) => cell.padEnd(columns[index][1]))
      .join("")
      .trimEnd(),
  );
}
