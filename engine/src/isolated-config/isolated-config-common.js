// Spec: prototype/deliverable3/interaction3/isolated-config
// What the flows of isolated-config share.
import { SubsetKind, createSubset } from "../shared/item-collection.js";
import { pickRandomItems } from "../shared/randomness.js";
import { VALID, invalid } from "../shared/verdict.js";

/** @typedef {import("../shared/item-collection.js").Item} Item */
/** @typedef {import("../shared/item-collection.js").ItemSubset} ItemSubset */
/** @typedef {import("../shared/item-collection.js").Partition} Partition */
/** @typedef {import("../shared/randomness.js").RandomInteger} RandomInteger */
/** @typedef {import("../guess/guess.js").GuessOutcome} GuessOutcome */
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
 * @property {GuessOutcome | null} outcome The full outcome, only for the report.
 * @property {GuessOutcome[] | null} seenBy What each player sees of it, from
 *   position 1 to N.
 */

export const ScenarioStatus = Object.freeze({
  Completed: "Completed",
  Invalid: "Invalid",
});

/** @type {ConfigRule[]} */
const commonRules = [
  [(config) => config.globalSize < 3, "global set must have at least 3 items"],
  [(config) => config.playerCount < 2, "at least 2 players are needed"],
  [
    (config) => config.finalAnswerSetSize < 1,
    "final answer set must not be empty",
  ],
];

/**
 * The global set of a scenario: the numbers from 1 to its size.
 *
 * @example
 * buildGlobalItemSet(3); // [1, 2, 3]
 *
 * @param {number} globalSize At least 3.
 * @returns {Item[]}
 * @throws {Error} With a smaller size.
 */
export function buildGlobalItemSet(globalSize) {
  if (globalSize < 3) {
    throw new Error(
      `global set must have at least 3 items: expected a size of 3 or more, got ${globalSize}`,
    );
  }
  return Array.from({ length: globalSize }, (_, index) => index + 1);
}

/**
 * The rules of every flow, checked before those of one flow.
 *
 * @example
 * validateCommonSettings({ globalSize: 2, playerCount: 2 }).status; // "Invalid"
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

/**
 * Draws the items to be guessed, which every flow needs.
 *
 * @example
 * drawFinalAnswerSet([1, 2, 3], 1, (low) => low).items; // [1]
 *
 * @param {Item[]} globalItemSet
 * @param {number} finalAnswerSetSize Smaller than the global set.
 * @param {RandomInteger} randomInteger
 * @returns {ItemSubset}
 */
export function drawFinalAnswerSet(
  globalItemSet,
  finalAnswerSetSize,
  randomInteger,
) {
  const items = pickRandomItems(
    globalItemSet,
    finalAnswerSetSize,
    randomInteger,
  );
  return createSubset(globalItemSet, SubsetKind.FinalAnswerSet, items);
}
