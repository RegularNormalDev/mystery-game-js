// Spec: prototype/deliverable3/interaction3/isolated-config, both guess flows
// Deals every set and plays one guess: in one flow the client responds to it,
// in the other the client makes it. It holds no game rules of its own.
import {
  buildGlobalItemSet,
  drawFinalAnswerSet,
  firstBrokenRule,
  invalidResult,
  scenarioResult,
  validateCommonSettings,
} from "./isolated-config-common.js";
import {
  GuessAction,
  InvalidGuess,
  guessOutcomeSeenBy,
} from "../guess/guess.js";
import {
  InvalidResponse,
  allowedResponses,
  matchingItems,
} from "../guessing-response/guessing-response.js";
import { startMainAction } from "../shared/action.js";
import {
  SubsetKind,
  createSubset,
  findSubset,
  partitionItemSet,
} from "../shared/item-collection.js";
import { pickRandomItems } from "../shared/randomness.js";
import {
  currentResponder,
  isGuessingResponseRoundOver,
  outcomeOfGuessingResponseRound,
  playGuessingResponseTurn,
  startGuessingResponseRound,
} from "../shared/turn-flow.js";
import { isInvalid } from "../shared/verdict.js";

/** @typedef {import("../shared/item-collection.js").Item} Item */
/** @typedef {import("../shared/item-collection.js").ItemSubset} ItemSubset */
/** @typedef {import("../shared/item-collection.js").Partition} Partition */
/** @typedef {import("../shared/randomness.js").RandomInteger} RandomInteger */
/** @typedef {import("../guessing-response/guessing-response.js").Response} Response */
/** @typedef {import("./isolated-config-common.js").ScenarioResult} ScenarioResult */
/** @typedef {import("./isolated-config-common.js").ConfigCheck} ConfigCheck */
/** @typedef {(playerSet: Item[], guess: Item[]) => Response} ClientResponse */
/** @typedef {(partition: Partition) => Item[]} ClientGuess */
/**
 * @typedef {object} SetSizes
 * @property {number} globalSize
 * @property {number} playerCount
 * @property {number} finalAnswerSetSize Items in the Final Answer Set, and so in the guess.
 * @property {number} playerSetSize Items in each Player Set.
 */
/** @typedef {SetSizes & { flow: "GuessingResponse", clientResponseFor: ClientResponse }} GuessingResponseConfig */
/** @typedef {SetSizes & { flow: "Guess", clientGuessFor: ClientGuess }} GuessConfig */

// Position 1 always guesses. In the guessing response flow the client is
// position 2, so it is always asked first.
const GUESSER_POSITION = 1;
const CLIENT_RESPONDER_POSITION = 2;

/** @type {import("./isolated-config-common.js").ConfigRule[]} */
const setSizeRules = [
  [(config) => config.playerSetSize < 1, "player set must not be empty"],
  [
    (config) =>
      config.finalAnswerSetSize + config.playerCount * config.playerSetSize >
      config.globalSize,
    "not enough items to deal every set",
  ],
];

/**
 * Says whether every set can be dealt with these sizes.
 *
 * @example
 * validateSetSizes({ globalSize: 7, playerCount: 3, finalAnswerSetSize: 2,
 *   playerSetSize: 2 }).status; // "Invalid"
 *
 * @param {SetSizes} config
 * @returns {ConfigCheck} With the first broken rule as the reason.
 */
export function validateSetSizes(config) {
  const common = validateCommonSettings(config);
  if (isInvalid(common)) {
    return common;
  }
  return firstBrokenRule(config, setSizeRules);
}

/**
 * Draws the Final Answer Set, then a Player Set for each player from what is
 * left.
 *
 * @example
 * dealSets({ globalSize: 10, playerCount: 3, finalAnswerSetSize: 2,
 *   playerSetSize: 2 }, (low) => low); // 1 2, then 3 4, 5 6 and 7 8
 *
 * @param {SetSizes} config Valid sizes.
 * @param {RandomInteger} randomInteger
 * @returns {Partition}
 */
export function dealSets(config, randomInteger) {
  const globalItemSet = buildGlobalItemSet(config.globalSize);
  const finalAnswerSet = drawFinalAnswerSet(
    globalItemSet,
    config.finalAnswerSetSize,
    randomInteger,
  );
  const itemsLeft = globalItemSet.filter(
    (item) => !finalAnswerSet.items.includes(item),
  );
  const playerSets = dealPlayerSets(
    globalItemSet,
    itemsLeft,
    config.playerCount,
    config.playerSetSize,
    randomInteger,
  );
  // Never Invalid: the config was validated and the sets share no item.
  return partitionItemSet(globalItemSet, [finalAnswerSet, ...playerSets]);
}

/**
 * Draws every Player Set, so that no two share an item.
 *
 * @example
 * dealPlayerSets([1, 2, 3, 4, 5], [2, 3, 4, 5], 2, 2, (low) => low); // 2 3, then 4 5
 *
 * @param {Item[]} globalItemSet
 * @param {Item[]} itemsLeft What the Final Answer Set leaves.
 * @param {number} playerCount
 * @param {number} playerSetSize All sets together must fit in the items left.
 * @param {RandomInteger} randomInteger
 * @returns {ItemSubset[]} One Player Set per position.
 */
export function dealPlayerSets(
  globalItemSet,
  itemsLeft,
  playerCount,
  playerSetSize,
  randomInteger,
) {
  let pool = [...itemsLeft];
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
 * Position 1 guesses random items and the client responds as position 2.
 *
 * @example
 * runGuessingResponseScenario(config, (low) => low).outcome.shownBy;
 *
 * @param {GuessingResponseConfig} config
 * @param {RandomInteger} randomInteger
 * @returns {ScenarioResult} Invalid configs and client responses included.
 */
export function runGuessingResponseScenario(config, randomInteger) {
  const automaticGuess = (partition) =>
    pickRandomItems(
      partition.globalItemSet,
      config.finalAnswerSetSize,
      randomInteger,
    );
  return runGuessFlow(config, automaticGuess, randomInteger);
}

/**
 * The client guesses as position 1. It receives every set, so a test can aim
 * its guess.
 *
 * @example
 * runGuessScenario(config, (low) => low).outcome.shownBy;
 *
 * @param {GuessConfig} config
 * @param {RandomInteger} randomInteger
 * @returns {ScenarioResult} Invalid configs and client guesses included.
 */
export function runGuessScenario(config, randomInteger) {
  const clientGuess = (partition) =>
    config.clientGuessFor(structuredClone(partition));
  return runGuessFlow(config, clientGuess, randomInteger);
}

/**
 * The steps both flows share.
 *
 * @param {GuessingResponseConfig | GuessConfig} config
 * @param {(partition: Partition) => Item[]} makeGuess
 * @param {RandomInteger} randomInteger
 * @returns {ScenarioResult}
 */
function runGuessFlow(config, makeGuess, randomInteger) {
  const check = validateSetSizes(config);
  if (isInvalid(check)) {
    return invalidResult(check.reason);
  }
  const partition = dealSets(config, randomInteger);
  const guess = makeGuess(partition);
  try {
    const outcome = playGuess(config, partition, guess, randomInteger);
    return completedGuess(config, partition, outcome);
  } catch (error) {
    return refusedMove(error);
  }
}

/**
 * @param {GuessingResponseConfig | GuessConfig} config
 * @param {Partition} partition
 * @param {Item[]} guess
 * @param {RandomInteger} randomInteger
 * @returns {import("../guess/guess.js").GuessOutcome}
 * @throws {InvalidGuess | InvalidResponse} For a move the rules do not allow.
 */
function playGuess(config, partition, guess, randomInteger) {
  const guessAction = startMainAction(GuessAction, GUESSER_POSITION, false);
  const round = startGuessingResponseRound(
    partition,
    guessAction,
    guess,
    config.playerCount,
  );
  playResponses(round, config, partition, randomInteger);
  return outcomeOfGuessingResponseRound(round);
}

/**
 * @param {import("../shared/turn-flow.js").GuessingResponseRound} round
 *   Changed in place until it is over.
 * @param {GuessingResponseConfig | GuessConfig} config
 * @param {Partition} partition
 * @param {RandomInteger} randomInteger
 * @throws {InvalidResponse} When the client's response is refused.
 */
function playResponses(round, config, partition, randomInteger) {
  while (!isGuessingResponseRoundOver(round)) {
    const position = currentResponder(round);
    const response = responseOf(
      position,
      config,
      partition,
      round.guess,
      randomInteger,
    );
    playGuessingResponseTurn(round, partition, response);
  }
}

/**
 * @param {number} position
 * @param {GuessingResponseConfig | GuessConfig} config
 * @param {Partition} partition
 * @param {Item[]} guess
 * @param {RandomInteger} randomInteger
 * @returns {Response} The client's choice, or an opponent's.
 */
function responseOf(position, config, partition, guess, randomInteger) {
  const isClient =
    config.flow === "GuessingResponse" &&
    position === CLIENT_RESPONDER_POSITION;
  if (!isClient) {
    return randomOpponentResponse(partition, position, guess, randomInteger);
  }
  const { items } = findSubset(partition, SubsetKind.PlayerSet, position);
  return config.clientResponseFor([...items], [...guess]);
}

/**
 * @param {GuessingResponseConfig | GuessConfig} config
 * @param {Partition} partition
 * @param {import("../guess/guess.js").GuessOutcome} outcome
 * @returns {ScenarioResult}
 */
function completedGuess(config, partition, outcome) {
  const seenBy = Array.from({ length: config.playerCount }, (_, index) =>
    guessOutcomeSeenBy(outcome, index + 1),
  );
  return scenarioResult({ partition, outcome, seenBy });
}

/**
 * @param {unknown} error
 * @returns {ScenarioResult}
 * @throws {unknown} Anything that is not a refused move of the client.
 */
function refusedMove(error) {
  if (error instanceof InvalidGuess || error instanceof InvalidResponse) {
    return invalidResult(error.reason);
  }
  throw error;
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
