// Spec: prototype/deliverable3/interaction1/config
// What both flows of config share.
import { VALID, invalid } from "../shared/verdict.js";

/** @typedef {import("../shared/item-collection.js").Item} Item */
/** @typedef {import("../shared/item-collection.js").Partition} Partition */
/** @typedef {import("../shared/turn-flow.js").Status} PlayerState */
/** @typedef {{ status: "Valid" } | import("../shared/verdict.js").Invalid} ConfigCheck */
/** @typedef {[(config: object) => boolean, string]} ConfigRule */
/**
 * A value a flow does not produce is null.
 *
 * @typedef {object} ScenarioResult
 * @property {"Completed" | "Invalid"} status
 * @property {string | null} reason Why the scenario is invalid.
 * @property {Partition | null} partition
 * @property {PlayerState | null} clientStatus Final answer flow.
 * @property {number | null} winnerPosition Final answer flow.
 * @property {Item[] | null} guess Guessing response flow.
 * @property {number | null} shownBy Null when everyone skipped.
 * @property {Item | null} shownItem Null when everyone skipped.
 */

export const ScenarioStatus = Object.freeze({
  Completed: "Completed",
  Invalid: "Invalid",
});

/** @type {ConfigRule[]} */
const commonRules = [
  [(config) => config.globalSize < 2, "global set must have at least 2 items"],
  [(config) => config.playerCount < 2, "at least 2 players are needed"],
];

/**
 * The global set of a scenario: the numbers from 1 to its size.
 *
 * @example
 * buildGlobalItemSet(3); // [1, 2, 3]
 *
 * @param {number} globalSize At least 2.
 * @returns {Item[]}
 * @throws {Error} With a smaller size.
 */
export function buildGlobalItemSet(globalSize) {
  if (globalSize < 2) {
    throw new Error(
      `global set must have at least 2 items: expected a size of 2 or more, got ${globalSize}`,
    );
  }
  return Array.from({ length: globalSize }, (_, index) => index + 1);
}

/**
 * The rules of both flows, checked before those of one flow.
 *
 * @example
 * validateCommonSettings({ globalSize: 1, playerCount: 2 }).status; // "Invalid"
 *
 * @param {object} config
 * @returns {ConfigCheck}
 */
export function validateCommonSettings(config) {
  return firstBrokenRule(config, commonRules);
}

/**
 * It never fixes a config.
 *
 * @example
 * firstBrokenRule({ guessSize: 0 }, rules).reason;
 *
 * @param {object} config
 * @param {ConfigRule[]} rules A test for "broken", and its reason.
 * @returns {ConfigCheck} With the first broken rule as the reason.
 */
export function firstBrokenRule(config, rules) {
  const broken = rules.find(([isBroken]) => isBroken(config));
  return broken ? invalid(broken[1]) : VALID;
}

/**
 * @example
 * scenarioResult({ status: "Invalid", reason: "unknown flow" }).guess; // null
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
    guess: null,
    shownBy: null,
    shownItem: null,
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
