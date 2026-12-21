// Spec: prototype/deliverable3/interaction4/config/connected-config
// Only for testing: plays whole matches between a client and random opponents.
// It holds no game rules.
import { distributeItems, validateSetSizes } from "./item-distribution.js";
import { ScenarioStatus } from "./scenario-status.js";
import {
  FinalAnswerAction,
  InvalidFinalAnswer,
} from "../action/final-answer/final-answer.js";
import { GuessAction, InvalidGuess } from "../action/guess/guess.js";
import { InvalidResponse } from "../action/guessing-response/guessing-response.js";
import { pickRandomItems } from "../shared/randomness.js";
import { isInvalid } from "../shared/verdict.js";
import { currentResponder, randomResponse } from "../turn/sub-turn.js";
import {
  InvalidMainAction,
  PlayerStatus,
  isMatchOver,
  matchSeenBy,
  playMainAction,
  respondToGuess,
  startMatch,
} from "../turn/turn-flow.js";

/** @typedef {import("../shared/item-collection.js").Item} Item */
/** @typedef {import("../shared/item-collection.js").Partition} Partition */
/** @typedef {import("../shared/randomness.js").RandomInteger} RandomInteger */
/** @typedef {import("../action/guessing-response/guessing-response.js").Response} Response */
/** @typedef {import("../turn/turn-flow.js").Match} Match */
/** @typedef {import("../turn/turn-flow.js").ChosenAction} ChosenAction */
/** @typedef {import("../turn/turn-flow.js").PlayedTurn} PlayedTurn */
/** @typedef {import("../turn/turn-flow.js").PlayerView} PlayerView */
/** @typedef {import("../turn/turn-flow.js").Status} Status */
/** @typedef {import("./item-distribution.js").SetSizes} SetSizes */
/**
 * @typedef {SetSizes & {
 *   clientActionFor: (view: PlayerView) => ChosenAction,
 *   clientResponseFor: (view: PlayerView, guess: Item[]) => Response,
 * }} MatchConfig
 */
/**
 * A value of an invalid scenario is null.
 *
 * @typedef {object} MatchScenarioResult
 * @property {"Completed" | "Invalid"} status
 * @property {string | null} reason
 * @property {Partition | null} partition
 * @property {Status | null} clientStatus
 * @property {number | null} winnerPosition
 * @property {PlayedTurn[] | null} playedTurns Full outcomes, only for the report.
 * @property {PlayerView[] | null} seenBy What each player sees at the end.
 */

// On average, an opponent gives a Final Answer on 1 of this many turns.
const OpponentTurnsPerFinalAnswer = 5;
const CLIENT_POSITION = 1;
const refusedMoves = [
  InvalidMainAction,
  InvalidGuess,
  InvalidFinalAnswer,
  InvalidResponse,
];

/**
 * Plays one whole match, the client at position 1.
 *
 * @example
 * runMatchScenario(config, randomInteger).winnerPosition;
 *
 * @param {MatchConfig} config
 * @param {RandomInteger} randomInteger A fixed one makes the run repeatable.
 * @returns {MatchScenarioResult} Invalid configs and client moves included.
 */
export function runMatchScenario(config, randomInteger) {
  const check = validateSetSizes(config);
  if (isInvalid(check)) {
    return invalidMatch(check.reason);
  }
  const partition = distributeItems(config, randomInteger);
  const match = startMatch(config.playerCount);
  try {
    while (!isMatchOver(match)) {
      playNextMove(match, config, partition, randomInteger);
    }
  } catch (error) {
    return refusedMatch(error);
  }
  return completedMatch(match, partition);
}

/**
 * Runs one match per combination of sizes.
 *
 * @example
 * runMatchScale([10], [2], [3], [1, 2], actionFor, responseFor, randomInteger); // 2 rows
 *
 * @param {number[]} globalSizes
 * @param {number[]} finalAnswerSetSizes
 * @param {number[]} playerCounts
 * @param {number[]} playerSetSizes
 * @param {MatchConfig["clientActionFor"]} clientActionFor
 * @param {MatchConfig["clientResponseFor"]} clientResponseFor
 * @param {RandomInteger} randomInteger
 * @returns {MatchScenarioResult[]} In the order of the lists, invalid rows kept.
 */
export function runMatchScale(
  globalSizes,
  finalAnswerSetSizes,
  playerCounts,
  playerSetSizes,
  clientActionFor,
  clientResponseFor,
  randomInteger,
) {
  const client = { clientActionFor, clientResponseFor };
  return allSetSizes(
    globalSizes,
    finalAnswerSetSizes,
    playerCounts,
    playerSetSizes,
  ).map((sizes) => runMatchScenario({ ...sizes, ...client }, randomInteger));
}

/**
 * @param {number[]} globalSizes
 * @param {number[]} finalAnswerSetSizes
 * @param {number[]} playerCounts
 * @param {number[]} playerSetSizes
 * @returns {SetSizes[]} One per combination, the last list varying first.
 */
function allSetSizes(
  globalSizes,
  finalAnswerSetSizes,
  playerCounts,
  playerSetSizes,
) {
  return globalSizes
    .flatMap((globalSize) =>
      finalAnswerSetSizes.map((finalAnswerSetSize) => ({
        globalSize,
        finalAnswerSetSize,
      })),
    )
    .flatMap((sizes) =>
      playerCounts.map((playerCount) => ({ ...sizes, playerCount })),
    )
    .flatMap((sizes) =>
      playerSetSizes.map((playerSetSize) => ({ ...sizes, playerSetSize })),
    );
}

/**
 * What an opponent does on their turn. It receives no set, so it cannot cheat.
 *
 * @example
 * randomOpponentAction([1, 2, 3], 1, (low) => low).kind; // FinalAnswerAction
 *
 * @param {Item[]} globalItemSet
 * @param {number} finalAnswerSetSize
 * @param {RandomInteger} randomInteger
 * @returns {ChosenAction}
 */
export function randomOpponentAction(
  globalItemSet,
  finalAnswerSetSize,
  randomInteger,
) {
  const isFinalAnswer = randomInteger(1, OpponentTurnsPerFinalAnswer) === 1;
  const kind = isFinalAnswer ? FinalAnswerAction : GuessAction;
  const move = pickRandomItems(
    globalItemSet,
    finalAnswerSetSize,
    randomInteger,
  );
  return { kind, move };
}

/**
 * A main action, or a response while a sub turn is open.
 *
 * @param {Match} match Changed in place.
 * @param {MatchConfig} config
 * @param {Partition} partition
 * @param {RandomInteger} randomInteger
 */
function playNextMove(match, config, partition, randomInteger) {
  if (match.subTurn === null) {
    const chosen = mainActionInMatch(match, config, partition, randomInteger);
    playMainAction(match, partition, chosen, randomInteger);
    return;
  }
  const response = responseInMatch(match, config, partition, randomInteger);
  respondToGuess(match, partition, response, randomInteger);
}

/**
 * @param {Match} match
 * @param {MatchConfig} config
 * @param {Partition} partition
 * @param {RandomInteger} randomInteger
 * @returns {ChosenAction} Of the player whose main turn it is.
 */
function mainActionInMatch(match, config, partition, randomInteger) {
  if (match.currentPosition === CLIENT_POSITION) {
    return config.clientActionFor(
      matchSeenBy(match, partition, CLIENT_POSITION),
    );
  }
  return randomOpponentAction(
    partition.globalItemSet,
    config.finalAnswerSetSize,
    randomInteger,
  );
}

/**
 * @param {Match} match
 * @param {MatchConfig} config
 * @param {Partition} partition
 * @param {RandomInteger} randomInteger
 * @returns {Response} Of the player who is asked now.
 */
function responseInMatch(match, config, partition, randomInteger) {
  if (currentResponder(match.subTurn) !== CLIENT_POSITION) {
    return randomResponse(match.subTurn, partition, randomInteger);
  }
  const view = matchSeenBy(match, partition, CLIENT_POSITION);
  return config.clientResponseFor(view, [...match.subTurn.guess]);
}

/**
 * @param {Match} match A finished one.
 * @param {Partition} partition
 * @returns {MatchScenarioResult}
 */
function completedMatch(match, partition) {
  const winner = match.players.find(
    (player) => player.status === PlayerStatus.Winner,
  );
  return matchResult({
    partition,
    clientStatus: match.players[0].status,
    winnerPosition: winner.position,
    playedTurns: match.playedTurns,
    seenBy: match.players.map(({ position }) =>
      matchSeenBy(match, partition, position),
    ),
  });
}

/**
 * @param {unknown} error
 * @returns {MatchScenarioResult}
 * @throws {unknown} Anything that is not a refused move of the client.
 */
function refusedMatch(error) {
  if (refusedMoves.some((Refused) => error instanceof Refused)) {
    return invalidMatch(error.reason);
  }
  throw error;
}

/**
 * @param {string} reason
 * @returns {MatchScenarioResult}
 */
function invalidMatch(reason) {
  return matchResult({ status: ScenarioStatus.Invalid, reason });
}

/**
 * @param {Partial<MatchScenarioResult>} values
 * @returns {MatchScenarioResult}
 */
function matchResult(values) {
  return {
    status: ScenarioStatus.Completed,
    reason: null,
    partition: null,
    clientStatus: null,
    winnerPosition: null,
    playedTurns: null,
    seenBy: null,
    ...values,
  };
}
