// Spec: prototype/deliverable3/interaction4/config/isolated-config
// What the flows of isolated-config share: their result.
import { ScenarioStatus } from "../scenario-status.js";

/** @typedef {import("../../shared/item-collection.js").Item} Item */
/** @typedef {import("../../shared/item-collection.js").Partition} Partition */
/** @typedef {import("../../action/guess/guess.js").GuessOutcome} GuessOutcome */
/** @typedef {import("../../turn/turn-flow.js").Status} PlayerState */
/**
 * A value a flow does not produce is null.
 *
 * @typedef {object} ScenarioResult
 * @property {"Completed" | "Invalid"} status
 * @property {string | null} reason Why the scenario is invalid.
 * @property {Partition | null} partition
 * @property {PlayerState | null} clientStatus Final answer flow.
 * @property {number | null} winnerPosition Final answer flow.
 * @property {GuessOutcome | null} outcome The full outcome, only for the report.
 * @property {GuessOutcome[] | null} seenBy What each player sees of it, from
 *   position 1 to N.
 */

/**
 * @example
 * scenarioResult({ status: "Invalid", reason: "unknown flow" }).outcome; // null
 *
 * @param {Partial<ScenarioResult>} values
 * @returns {ScenarioResult}
 */
export function scenarioResult(values) {
  return {
    status: ScenarioStatus.Completed,
    reason: null,
    partition: null,
    clientStatus: null,
    winnerPosition: null,
    outcome: null,
    seenBy: null,
    ...values,
  };
}

/**
 * @example
 * invalidResult("unknown flow").status; // "Invalid"
 *
 * @param {string} reason
 * @returns {ScenarioResult}
 */
export function invalidResult(reason) {
  return scenarioResult({ status: ScenarioStatus.Invalid, reason });
}
