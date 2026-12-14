// Spec: prototype/deliverable2/interaction4/config, guessing response flow
// Deals the Player Sets, draws a guess and runs one guessing round.
import {
  buildGlobalItemSet,
  checkConfig,
  invalidResult,
  scenarioResult,
} from "./config-common.js";
import {
  InvalidResponse,
  allowedResponses,
  matchingItems,
} from "./guessing-response.js";
import {
  SubsetKind,
  createSubset,
  findSubset,
  partitionItemSet,
} from "./item-collection.js";
import { pickRandomItems } from "./randomness.js";
import {
  currentPlayer,
  isGuessingRoundOver,
  playGuessTurn,
  startGuessingRound,
} from "./turn-flow.js";
import { isInvalid } from "./verdict.js";

/** @typedef {import("./item-collection.js").Item} Item */
/** @typedef {import("./item-collection.js").ItemSubset} ItemSubset */
/** @typedef {import("./item-collection.js").Partition} Partition */
/** @typedef {import("./randomness.js").RandomInteger} RandomInteger */
/** @typedef {import("./guessing-response.js").Response} Response */
/** @typedef {import("./turn-flow.js").GuessingRound} GuessingRound */
/** @typedef {import("./config-common.js").ScenarioResult} ScenarioResult */
/** @typedef {(playerSet: Item[], guess: Item[]) => Response} ClientResponse */
/**
 * @typedef {object} GuessingConfig
 * @property {"GuessingResponse"} flow
 * @property {number} globalSize
 * @property {number} playerCount
 * @property {number} playerSetSize Items in each Player Set.
 * @property {number} guessSize
 * @property {ClientResponse} clientResponseFor The response of position 1.
 */

/** @type {import("./config-common.js").ConfigRule[]} */
const guessingRules = [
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
 * Plays one round: the client at position 1, opponents choosing at random
 * among the allowed responses.
 *
 * @example
 * runGuessingResponse(config, (low) => low).shownBy;
 *
 * @param {GuessingConfig} config
 * @param {RandomInteger} randomInteger
 * @returns {ScenarioResult} Invalid configs and client responses included.
 */
export function runGuessingResponse(config, randomInteger) {
  const check = checkConfig(config, guessingRules);
  if (isInvalid(check)) {
    return invalidResult(check.reason);
  }
  const globalItemSet = buildGlobalItemSet(config.globalSize);
  const playerSets = dealPlayerSets(globalItemSet, config, randomInteger);
  // Never Invalid: the config was validated and the sets share no item.
  const partition = partitionItemSet(globalItemSet, playerSets);
  const guess = pickRandomItems(globalItemSet, config.guessSize, randomInteger);
  const round = startGuessingRound(config.playerCount, guess);
  const reason = playRound(round, partition, config, randomInteger);
  if (reason !== null) {
    return invalidResult(reason);
  }
  const { shownBy, shownItem } = round;
  return scenarioResult({ partition, guess, shownBy, shownItem });
}

/**
 * @param {Item[]} globalItemSet
 * @param {GuessingConfig} config
 * @param {RandomInteger} randomInteger
 * @returns {ItemSubset[]} One Player Set per position.
 */
function dealPlayerSets(globalItemSet, config, randomInteger) {
  let pool = [...globalItemSet];
  return Array.from({ length: config.playerCount }, (_, index) => {
    const items = drawFrom(pool, config.playerSetSize, randomInteger);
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
 * @param {GuessingRound} round Changed in place.
 * @param {Partition} partition
 * @param {GuessingConfig} config
 * @param {RandomInteger} randomInteger
 * @returns {string | null} Why the client's response is refused, if it is.
 */
function playRound(round, partition, config, randomInteger) {
  try {
    while (!isGuessingRoundOver(round)) {
      const response = chooseResponse(round, partition, config, randomInteger);
      playGuessTurn(round, partition, response);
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
 * @param {GuessingRound} round
 * @param {Partition} partition
 * @param {GuessingConfig} config
 * @param {RandomInteger} randomInteger
 * @returns {Response} The current player's choice.
 */
function chooseResponse(round, partition, config, randomInteger) {
  const { position } = currentPlayer(round.match);
  if (position === 1) {
    const { items } = findSubset(partition, SubsetKind.PlayerSet, position);
    return config.clientResponseFor([...items], [...round.guess]);
  }
  const matching = matchingItems(partition, position, round.guess);
  const options = allowedResponses(matching);
  return options[randomInteger(0, options.length - 1)];
}
