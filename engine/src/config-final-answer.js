// Spec: prototype/deliverable2/interaction4/config, final answer flow
// Builds and runs one match. It holds no game rules of its own.
import {
  buildGlobalItemSet,
  checkConfig,
  invalidResult,
  scenarioResult,
} from "./config-common.js";
import { InvalidFinalAnswer } from "./final-answer.js";
import {
  SubsetKind,
  createSubset,
  findSubset,
  partitionItemSet,
} from "./item-collection.js";
import { pickRandomItems } from "./randomness.js";
import { PlayerStatus, isOver, playTurn, startMatch } from "./turn-flow.js";
import { isInvalid } from "./verdict.js";

/** @typedef {import("./item-collection.js").Item} Item */
/** @typedef {import("./item-collection.js").Partition} Partition */
/** @typedef {import("./randomness.js").RandomInteger} RandomInteger */
/** @typedef {import("./turn-flow.js").Match} Match */
/** @typedef {import("./config-common.js").ScenarioResult} ScenarioResult */
/** @typedef {import("./config-common.js").ConfigCheck} ConfigCheck */
/** @typedef {(finalAnswerSet: Item[]) => Item[]} ClientAnswer */
/**
 * @typedef {object} FinalAnswerConfig
 * @property {"FinalAnswer"} flow
 * @property {number} globalSize
 * @property {number} playerCount
 * @property {number} subsetSize Items in the Final Answer Set.
 * @property {ClientAnswer} clientAnswerFor The answer of position 1.
 */

/** @type {import("./config-common.js").ConfigRule[]} */
const finalAnswerRules = [
  [(config) => config.subsetSize < 1, "final answer set must not be empty"],
  [
    (config) => config.subsetSize >= config.globalSize,
    "subset must be smaller than the global set",
  ],
];

/**
 * Says whether a match can be run with these sizes.
 *
 * @example
 * validateFinalAnswerConfig({ globalSize: 5, subsetSize: 5, playerCount: 2 })
 *   .status; // "Invalid"
 *
 * @param {Omit<FinalAnswerConfig, "flow" | "clientAnswerFor">} config
 * @returns {ConfigCheck}
 */
export function validateFinalAnswerConfig(config) {
  return checkConfig(config, finalAnswerRules);
}

/**
 * Plays one match: the client at position 1, random opponents after it.
 *
 * @example
 * runFinalAnswer(config, (low) => low).winnerPosition;
 *
 * @param {FinalAnswerConfig} config
 * @param {RandomInteger} randomInteger
 * @returns {ScenarioResult} Invalid configs and client answers included.
 */
export function runFinalAnswer(config, randomInteger) {
  const check = validateFinalAnswerConfig(config);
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
  return completedMatch(match, partition);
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
 * @param {FinalAnswerConfig} config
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
 * @param {Match} match
 * @param {Partition} partition
 * @returns {ScenarioResult}
 */
function completedMatch(match, partition) {
  const winner = match.players.find(
    (player) => player.status === PlayerStatus.Winner,
  );
  return scenarioResult({
    partition,
    clientStatus: match.players[0].status,
    winnerPosition: winner.position,
  });
}
