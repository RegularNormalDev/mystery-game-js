// Spec: prototype/deliverable3/interaction2/config, final answer flow
// Builds and runs one match. It holds no game rules of its own.
import {
  buildGlobalItemSet,
  firstBrokenRule,
  invalidResult,
  scenarioResult,
  validateCommonSettings,
} from "./config-common.js";
import { InvalidFinalAnswer } from "../final-answer/final-answer.js";
import {
  SubsetKind,
  createSubset,
  findSubset,
  partitionItemSet,
} from "../shared/item-collection.js";
import { pickRandomItems } from "../shared/randomness.js";
import {
  FinalAnswerPlayerStatus,
  isFinalAnswerMatchOver,
  playFinalAnswerTurn,
  startFinalAnswerMatch,
} from "../shared/turn-flow.js";
import { isInvalid } from "../shared/verdict.js";

/** @typedef {import("../shared/item-collection.js").Item} Item */
/** @typedef {import("../shared/item-collection.js").Partition} Partition */
/** @typedef {import("../shared/randomness.js").RandomInteger} RandomInteger */
/** @typedef {import("../shared/turn-flow.js").TurnOrder} TurnOrder */
/** @typedef {import("./config-common.js").ScenarioResult} ScenarioResult */
/** @typedef {import("./config-common.js").ConfigCheck} ConfigCheck */
/** @typedef {(finalAnswerSet: Item[]) => Item[]} ClientAnswer */
/**
 * @typedef {object} FinalAnswerConfig
 * @property {"FinalAnswer"} flow
 * @property {number} globalSize
 * @property {number} playerCount
 * @property {number} finalAnswerSetSize Items in the Final Answer Set.
 * @property {ClientAnswer} clientAnswerFor The answer of position 1.
 */

/** @type {import("./config-common.js").ConfigRule[]} */
const finalAnswerRules = [
  [
    (config) => config.finalAnswerSetSize < 1,
    "final answer set must not be empty",
  ],
  [
    (config) => config.finalAnswerSetSize >= config.globalSize,
    "subset must be smaller than the global set",
  ],
];

/**
 * Says whether a match can be run with these sizes.
 *
 * @example
 * validateFinalAnswerConfig({ globalSize: 5, finalAnswerSetSize: 5, playerCount: 2 })
 *   .status; // "Invalid"
 *
 * @param {Omit<FinalAnswerConfig, "flow" | "clientAnswerFor">} config
 * @returns {ConfigCheck}
 */
export function validateFinalAnswerConfig(config) {
  const common = validateCommonSettings(config);
  if (isInvalid(common)) {
    return common;
  }
  return firstBrokenRule(config, finalAnswerRules);
}

/**
 * Plays one match: the client at position 1, random opponents after it.
 *
 * @example
 * runFinalAnswerScenario(config, (low) => low).winnerPosition;
 *
 * @param {FinalAnswerConfig} config
 * @param {RandomInteger} randomInteger
 * @returns {ScenarioResult} Invalid configs and client answers included.
 */
export function runFinalAnswerScenario(config, randomInteger) {
  const check = validateFinalAnswerConfig(config);
  if (isInvalid(check)) {
    return invalidResult(check.reason);
  }
  const globalItemSet = buildGlobalItemSet(config.globalSize);
  const draw = () =>
    pickRandomItems(globalItemSet, config.finalAnswerSetSize, randomInteger);
  const partition = partitionWithFinalAnswerSet(globalItemSet, draw());
  const match = startFinalAnswerMatch(config.playerCount);
  const reason = playClientFinalAnswerTurn(match, partition, config);
  if (reason !== null) {
    return invalidResult(reason);
  }
  playOpponentFinalAnswerTurns(match, partition, draw);
  return completedFinalAnswerMatch(match, partition);
}

/**
 * Never Invalid: the config was validated and the items were drawn from the set.
 *
 * @param {Item[]} globalItemSet
 * @param {Item[]} drawnItems
 * @returns {Partition}
 */
function partitionWithFinalAnswerSet(globalItemSet, drawnItems) {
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
 * @param {TurnOrder} match Changed in place.
 * @param {Partition} partition
 * @param {FinalAnswerConfig} config
 * @returns {string | null} Why the answer cannot be judged, if it cannot.
 */
function playClientFinalAnswerTurn(match, partition, config) {
  const { items } = findSubset(partition, SubsetKind.FinalAnswerSet);
  try {
    playFinalAnswerTurn(match, partition, config.clientAnswerFor([...items]));
    return null;
  } catch (error) {
    if (!(error instanceof InvalidFinalAnswer)) {
      throw error;
    }
    return error.reason;
  }
}

/**
 * @param {TurnOrder} match Changed in place.
 * @param {Partition} partition
 * @param {() => Item[]} drawAnswer
 */
function playOpponentFinalAnswerTurns(match, partition, drawAnswer) {
  while (!isFinalAnswerMatchOver(match)) {
    playFinalAnswerTurn(match, partition, drawAnswer());
  }
}

/**
 * @param {TurnOrder} match
 * @param {Partition} partition
 * @returns {ScenarioResult}
 */
function completedFinalAnswerMatch(match, partition) {
  const winner = match.players.find(
    (player) => player.status === FinalAnswerPlayerStatus.Winner,
  );
  return scenarioResult({
    partition,
    clientStatus: match.players[0].status,
    winnerPosition: winner.position,
  });
}
