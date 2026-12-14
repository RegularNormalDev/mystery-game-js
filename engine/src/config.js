// Spec: prototype/deliverable2/interaction1/config
// Builds and runs scenarios. It holds no game rules of its own.
import { InvalidFinalAnswer } from "./final-answer.js";
import {
  SubsetKind,
  createSubset,
  findSubset,
  partitionItemSet,
} from "./item-collection.js";
import { pickRandomItems } from "./randomness.js";
import { PlayerStatus, isOver, playTurn, startMatch } from "./turn-flow.js";
import { VALID, invalid, isInvalid } from "./verdict.js";

/** @typedef {import("./item-collection.js").Item} Item */
/** @typedef {import("./item-collection.js").Partition} Partition */
/** @typedef {import("./randomness.js").RandomInteger} RandomInteger */
/** @typedef {import("./turn-flow.js").Match} Match */
/** @typedef {import("./turn-flow.js").Status} PlayerState */
/** @typedef {(finalAnswerSet: Item[]) => Item[]} ClientAnswer */
/**
 * @typedef {object} ScenarioConfig
 * @property {number} globalSize
 * @property {number} subsetSize
 * @property {number} playerCount
 * @property {ClientAnswer} clientAnswerFor The answer of position 1.
 */
/**
 * @typedef {object} ScenarioResult
 * @property {"Completed" | "Invalid"} status
 * @property {string | null} reason Why the scenario is invalid.
 * @property {PlayerState | null} clientStatus
 * @property {number | null} winnerPosition Null only when invalid.
 */
/** @typedef {{ status: "Valid" } | import("./verdict.js").Invalid} ConfigCheck */

export const ScenarioStatus = Object.freeze({
  Completed: "Completed",
  Invalid: "Invalid",
});

/** @type {[(config: ScenarioConfig) => boolean, string][]} */
const brokenConfigRules = [
  [(config) => config.globalSize < 2, "global set must have at least 2 items"],
  [(config) => config.subsetSize < 1, "final answer set must not be empty"],
  [
    (config) => config.subsetSize >= config.globalSize,
    "subset must be smaller than the global set",
  ],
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
 * Says whether a config can be run. It never fixes one.
 *
 * @example
 * validateConfig({ globalSize: 5, subsetSize: 5, playerCount: 2 }).status; // "Invalid"
 *
 * @param {ScenarioConfig} config
 * @returns {ConfigCheck} With the first broken rule as the reason.
 */
export function validateConfig(config) {
  const broken = brokenConfigRules.find(([isBroken]) => isBroken(config));
  if (broken) {
    return invalid(broken[1]);
  }
  return VALID;
}

/**
 * Plays one match: the client at position 1, random opponents after it.
 *
 * @example
 * const config = { globalSize: 5, subsetSize: 2, playerCount: 2,
 *   clientAnswerFor: (correct) => correct };
 * runScenario(config, (low) => low).winnerPosition; // 1
 *
 * @param {ScenarioConfig} config
 * @param {RandomInteger} randomInteger A fixed one makes the run repeatable.
 * @returns {ScenarioResult} Invalid configs and client answers included.
 */
export function runScenario(config, randomInteger) {
  const check = validateConfig(config);
  if (isInvalid(check)) {
    return invalidResult(check.reason);
  }
  const globalItemSet = buildGlobalItemSet(config.globalSize);
  const draw = () =>
    pickRandomItems(globalItemSet, config.subsetSize, randomInteger);
  const partition = dealFinalAnswerSet(globalItemSet, draw());
  const match = startMatch(config.playerCount);
  const reason = playClientTurn(match, partition, config);
  if (reason !== null) {
    return invalidResult(reason);
  }
  playOpponents(match, partition, draw);
  return completedResult(match);
}

/**
 * Runs every combination of sizes and player counts, one report row each.
 *
 * @example
 * runScale([5, 10], [2], [2, 4], (correct) => correct, (low) => low); // 4 rows
 *
 * @param {number[]} globalSizes
 * @param {number[]} subsetSizes
 * @param {number[]} playerCounts
 * @param {ClientAnswer} clientAnswerFor
 * @param {RandomInteger} randomInteger
 * @returns {ScenarioResult[]} In the order of the lists, invalid rows kept.
 */
export function runScale(
  globalSizes,
  subsetSizes,
  playerCounts,
  clientAnswerFor,
  randomInteger,
) {
  const configs = globalSizes.flatMap((globalSize) =>
    subsetSizes.flatMap((subsetSize) =>
      playerCounts.map((playerCount) => ({
        globalSize,
        subsetSize,
        playerCount,
        clientAnswerFor,
      })),
    ),
  );
  return configs.map((config) => runScenario(config, randomInteger));
}

/**
 * Never Invalid: the config was validated and the items were drawn from the set.
 *
 * @param {Item[]} globalItemSet
 * @param {Item[]} drawnItems
 * @returns {Partition}
 */
function dealFinalAnswerSet(globalItemSet, drawnItems) {
  const finalAnswerSet = createSubset(
    globalItemSet,
    SubsetKind.FinalAnswerSet,
    drawnItems,
  );
  return partitionItemSet(globalItemSet, [finalAnswerSet]);
}

/**
 * Position 1 is the client, and the only player whose answer can be invalid.
 *
 * @param {Match} match Changed in place.
 * @param {Partition} partition
 * @param {ScenarioConfig} config
 * @returns {string | null} Why the answer cannot be judged, if it cannot.
 */
function playClientTurn(match, partition, config) {
  const { items } = findSubset(partition, SubsetKind.FinalAnswerSet);
  try {
    playTurn(match, partition, config.clientAnswerFor([...items]));
    return null;
  } catch (error) {
    if (!(error instanceof InvalidFinalAnswer)) {
      throw error;
    }
    return error.reason;
  }
}

/**
 * @param {Match} match Changed in place.
 * @param {Partition} partition
 * @param {() => Item[]} drawAnswer
 */
function playOpponents(match, partition, drawAnswer) {
  while (!isOver(match)) {
    playTurn(match, partition, drawAnswer());
  }
}

/**
 * @param {string} reason
 * @returns {ScenarioResult}
 */
function invalidResult(reason) {
  return {
    status: ScenarioStatus.Invalid,
    reason,
    clientStatus: null,
    winnerPosition: null,
  };
}

/**
 * @param {Match} match
 * @returns {ScenarioResult}
 */
function completedResult(match) {
  const winner = match.players.find(
    (player) => player.status === PlayerStatus.Winner,
  );
  return {
    status: ScenarioStatus.Completed,
    reason: null,
    clientStatus: match.players[0].status,
    winnerPosition: winner.position,
  };
}
