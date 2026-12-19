// Spec: prototype/deliverable3/interaction1/config, guessing response flow
// Deals the Player Sets, draws a guess and runs one guessing response round.
import {
  buildGlobalItemSet,
  firstBrokenRule,
  invalidResult,
  scenarioResult,
  validateCommonSettings,
} from "./config-common.js";
import {
  InvalidResponse,
  allowedResponses,
  matchingItems,
} from "../guessing-response/guessing-response.js";
import {
  SubsetKind,
  createSubset,
  findSubset,
  partitionItemSet,
} from "../shared/item-collection.js";
import { pickRandomItems } from "../shared/randomness.js";
import {
  currentPlayer,
  isGuessingResponseRoundOver,
  playGuessingResponseTurn,
  startGuessingResponseRound,
} from "../shared/turn-flow.js";
import { isInvalid } from "../shared/verdict.js";

/** @typedef {import("../shared/item-collection.js").Item} Item */
/** @typedef {import("../shared/item-collection.js").ItemSubset} ItemSubset */
/** @typedef {import("../shared/item-collection.js").Partition} Partition */
/** @typedef {import("../shared/randomness.js").RandomInteger} RandomInteger */
/** @typedef {import("../guessing-response/guessing-response.js").Response} Response */
/** @typedef {import("../shared/turn-flow.js").GuessingResponseRound} GuessingResponseRound */
/** @typedef {import("./config-common.js").ScenarioResult} ScenarioResult */
/** @typedef {import("./config-common.js").ConfigCheck} ConfigCheck */
/** @typedef {(playerSet: Item[], guess: Item[]) => Response} ClientResponse */
/**
 * @typedef {object} GuessingResponseConfig
 * @property {"GuessingResponse"} flow
 * @property {number} globalSize
 * @property {number} playerCount
 * @property {number} playerSetSize Items in each Player Set.
 * @property {number} guessSize
 * @property {ClientResponse} clientResponseFor The response of position 1.
 */

/** @type {import("./config-common.js").ConfigRule[]} */
const guessingResponseRules = [
  [(config) => config.playerSetSize < 1, "player set must not be empty"],
  [
    (config) => config.playerCount * config.playerSetSize > config.globalSize,
    "not enough items to deal every player set",
  ],
  [(config) => config.guessSize < 1, "guess must not be empty"],
  [
    (config) => config.guessSize >= config.globalSize,
    "guess must be smaller than the global set",
  ],
];

/**
 * Says whether a round can be set up with these sizes.
 *
 * @example
 * validateGuessingResponseConfig({ globalSize: 5, playerCount: 3,
 *   playerSetSize: 2, guessSize: 1 }).status; // "Invalid"
 *
 * @param {Omit<GuessingResponseConfig, "flow" | "clientResponseFor">} config
 * @returns {ConfigCheck} With the first broken rule as the reason.
 */
export function validateGuessingResponseConfig(config) {
  const common = validateCommonSettings(config);
  if (isInvalid(common)) {
    return common;
  }
  return firstBrokenRule(config, guessingResponseRules);
}

/**
 * Plays one round: the client at position 1, opponents choosing at random
 * among the allowed responses.
 *
 * @example
 * runGuessingResponseScenario(config, (low) => low).shownBy;
 *
 * @param {GuessingResponseConfig} config
 * @param {RandomInteger} randomInteger
 * @returns {ScenarioResult} Invalid configs and client responses included.
 */
export function runGuessingResponseScenario(config, randomInteger) {
  const check = validateGuessingResponseConfig(config);
  if (isInvalid(check)) {
    return invalidResult(check.reason);
  }
  const globalItemSet = buildGlobalItemSet(config.globalSize);
  const partition = partitionWithPlayerSets(
    globalItemSet,
    config,
    randomInteger,
  );
  const guess = pickRandomItems(globalItemSet, config.guessSize, randomInteger);
  const round = startGuessingResponseRound(config.playerCount, guess);
  return finishGuessingResponseScenario(
    round,
    partition,
    config,
    randomInteger,
  );
}

/**
 * @param {GuessingResponseRound} round Changed in place.
 * @param {Partition} partition
 * @param {GuessingResponseConfig} config
 * @param {RandomInteger} randomInteger
 * @returns {ScenarioResult}
 */
function finishGuessingResponseScenario(
  round,
  partition,
  config,
  randomInteger,
) {
  const reason = playGuessingResponseRound(
    round,
    partition,
    config,
    randomInteger,
  );
  if (reason !== null) {
    return invalidResult(reason);
  }
  const { guess, shownBy, shownItem } = round;
  return scenarioResult({ partition, guess, shownBy, shownItem });
}

/**
 * Never Invalid: the config was validated and the sets share no item.
 *
 * @param {Item[]} globalItemSet
 * @param {GuessingResponseConfig} config
 * @param {RandomInteger} randomInteger
 * @returns {Partition}
 */
function partitionWithPlayerSets(globalItemSet, config, randomInteger) {
  const playerSets = dealPlayerSets(
    globalItemSet,
    config.playerCount,
    config.playerSetSize,
    randomInteger,
  );
  return partitionItemSet(globalItemSet, playerSets);
}

/**
 * Draws every Player Set, so that no two share an item.
 *
 * @example
 * dealPlayerSets([1, 2, 3, 4], 2, 2, (low) => low); // 1 2, then 3 4
 *
 * @param {Item[]} globalItemSet
 * @param {number} playerCount
 * @param {number} playerSetSize All sets together must fit in the global set.
 * @param {RandomInteger} randomInteger
 * @returns {ItemSubset[]} One Player Set per position.
 */
export function dealPlayerSets(
  globalItemSet,
  playerCount,
  playerSetSize,
  randomInteger,
) {
  let pool = [...globalItemSet];
  return Array.from({ length: playerCount }, (_, index) => {
    const items = drawFrom(pool, playerSetSize, randomInteger);
    pool = pool.filter((item) => !items.includes(item));
    const kind = SubsetKind.PlayerSet;
    return createSubset(globalItemSet, kind, items, index + 1);
  });
}

/**
 * The last items are taken directly: randomness never draws a whole set.
 *
 * @param {Item[]} pool
 * @param {number} count At most the size of the pool.
 * @param {RandomInteger} randomInteger
 * @returns {Item[]}
 */
function drawFrom(pool, count, randomInteger) {
  if (count === pool.length) {
    return [...pool];
  }
  return pickRandomItems(pool, count, randomInteger);
}

/**
 * @param {GuessingResponseRound} round Changed in place.
 * @param {Partition} partition
 * @param {GuessingResponseConfig} config
 * @param {RandomInteger} randomInteger
 * @returns {string | null} Why the client's response is refused, if it is.
 */
function playGuessingResponseRound(round, partition, config, randomInteger) {
  try {
    while (!isGuessingResponseRoundOver(round)) {
      const response = chooseResponse(round, partition, config, randomInteger);
      playGuessingResponseTurn(round, partition, response);
    }
    return null;
  } catch (error) {
    if (!(error instanceof InvalidResponse)) {
      throw error;
    }
    return error.reason;
  }
}

/**
 * Position 1 is the client, the others are opponents.
 *
 * @param {GuessingResponseRound} round
 * @param {Partition} partition
 * @param {GuessingResponseConfig} config
 * @param {RandomInteger} randomInteger
 * @returns {Response} The current player's choice.
 */
function chooseResponse(round, partition, config, randomInteger) {
  const { position } = currentPlayer(round.turns);
  if (position !== 1) {
    return randomOpponentResponse(
      partition,
      position,
      round.guess,
      randomInteger,
    );
  }
  const { items } = findSubset(partition, SubsetKind.PlayerSet, position);
  return config.clientResponseFor([...items], [...round.guess]);
}

/**
 * An opponent picks at random among the allowed responses.
 *
 * @example
 * randomOpponentResponse(partition, 2, [4, 7], (low) => low);
 *
 * @param {Partition} partition
 * @param {number} position
 * @param {Item[]} guess
 * @param {RandomInteger} randomInteger
 * @returns {Response}
 */
export function randomOpponentResponse(
  partition,
  position,
  guess,
  randomInteger,
) {
  const options = allowedResponses(matchingItems(partition, position, guess));
  return options[randomInteger(0, options.length - 1)];
}
