// Spec: prototype/deliverable3/interaction4/turn/sub-turn
// The responses to one guess, one player at a time, until an item is shown or
// everyone has skipped. It does not know who is eliminated.
import { outcomeOfGuess, requiredResponses } from "../action/guess/guess.js";
import {
  ResponseType,
  acceptResponse,
  allowedResponses,
  matchingItems,
} from "../action/guessing-response/guessing-response.js";
import { automaticMove } from "../action/action.js";

/** @typedef {import("../action/action.js").Action} Action */
/** @typedef {import("../shared/item-collection.js").Item} Item */
/** @typedef {import("../shared/item-collection.js").Partition} Partition */
/** @typedef {import("../shared/randomness.js").RandomInteger} RandomInteger */
/** @typedef {import("../action/guess/guess.js").PlayerResponse} PlayerResponse */
/** @typedef {import("../action/guess/guess.js").GuessOutcome} GuessOutcome */
/** @typedef {import("../action/guess/guess.js").InvalidGuess} InvalidGuess */
/** @typedef {import("../action/guessing-response/guessing-response.js").Response} Response */
/** @typedef {import("../action/guessing-response/guessing-response.js").InvalidResponse} InvalidResponse */
/**
 * @typedef {object} GuessingResponseRound
 * @property {Action} guessAction
 * @property {Item[]} guess
 * @property {Action[]} required The responses the guess asks for, in order.
 * @property {PlayerResponse[]} responses One for each player who has responded.
 */

/**
 * The sub turn of one guess: the others respond, one at a time, from the player
 * after the guesser and going around once.
 *
 * @example
 * startGuessingResponseRound(partition, guessAction, [4, 7], 3);
 *
 * @param {Partition} partition
 * @param {Action} guessAction
 * @param {Item[]} guess
 * @param {number} playerCount At least 2.
 * @returns {GuessingResponseRound}
 * @throws {Error} With fewer than 2 players or a guesser outside them.
 * @throws {InvalidGuess} Then there is no round, and nobody is asked.
 */
export function startGuessingResponseRound(
  partition,
  guessAction,
  guess,
  playerCount,
) {
  const positions = positionsAfter(guessAction.actorPosition, playerCount);
  const required = requiredResponses(partition, guessAction, guess, positions);
  return { guessAction, guess: [...guess], required, responses: [] };
}

/**
 * Every position, starting after this one and going around once. It ends with
 * this one: guess leaves the guesser out of who must respond.
 *
 * @example
 * positionsAfter(2, 3); // [3, 1, 2]
 *
 * @param {number} position From 1 to the player count.
 * @param {number} playerCount At least 2.
 * @returns {number[]}
 * @throws {Error} With fewer than 2 players or a position outside them.
 */
export function positionsAfter(position, playerCount) {
  assertPositionInRound(position, playerCount);
  return Array.from(
    { length: playerCount },
    (_, index) => ((position + index) % playerCount) + 1,
  );
}

/**
 * A round ends at the first shown item, or after the last required response.
 *
 * @example
 * isGuessingResponseRoundOver(round); // false before anyone responds
 *
 * @param {GuessingResponseRound} round
 * @returns {boolean}
 */
export function isGuessingResponseRoundOver(round) {
  const last = round.responses.at(-1);
  if (last === undefined) {
    return false;
  }
  return (
    last.response.type === ResponseType.Show ||
    round.responses.length === round.required.length
  );
}

/**
 * The position of the player who is asked now.
 *
 * @example
 * currentResponder(round); // 2 when position 1 has just guessed
 *
 * @param {GuessingResponseRound} round
 * @returns {number}
 * @throws {Error} When the round is over.
 */
export function currentResponder(round) {
  assertRoundNotOver(round);
  return round.required[round.responses.length].actorPosition;
}

/**
 * Applies the current player's response. A skip passes the turn.
 *
 * @example
 * playGuessingResponseTurn(round, partition, { type: "Skip" });
 *
 * @param {GuessingResponseRound} round Changed in place.
 * @param {Partition} partition Holds the Player Sets.
 * @param {Response} response
 * @returns {GuessingResponseRound}
 * @throws {Error} When the round is over or the player has no Player Set.
 * @throws {InvalidResponse} Before anything changes.
 */
export function playGuessingResponseTurn(round, partition, response) {
  const position = currentResponder(round);
  const accepted = acceptResponse(partition, position, round.guess, response);
  round.responses.push({ position, response: accepted });
  return round;
}

/**
 * One allowed response of the player who is asked now, for a player who does
 * not choose. The round does not change.
 *
 * @example
 * randomResponse(round, partition, (low) => low);
 *
 * @param {GuessingResponseRound} round
 * @param {Partition} partition
 * @param {RandomInteger} randomInteger
 * @returns {Response}
 */
export function randomResponse(round, partition, randomInteger) {
  const position = currentResponder(round);
  const matching = matchingItems(partition, position, round.guess);
  return automaticMove(allowedResponses(matching), randomInteger);
}

/**
 * What the guess gets back. The round only collects; guess decides.
 *
 * @example
 * outcomeOfGuessingResponseRound(round).shownBy;
 *
 * @param {GuessingResponseRound} round
 * @returns {GuessOutcome}
 * @throws {Error} When the round is not over.
 */
export function outcomeOfGuessingResponseRound(round) {
  const { guessAction, guess, required, responses } = round;
  return outcomeOfGuess(guessAction, guess, required, responses);
}

/**
 * @param {number} position
 * @param {number} playerCount
 */
function assertPositionInRound(position, playerCount) {
  if (playerCount < 2) {
    throw new Error(
      `at least 2 players are needed: expected a count of 2 or more, got ${playerCount}`,
    );
  }
  if (position < 1 || position > playerCount) {
    throw new Error(
      `the position must be in the round: expected 1 to ${playerCount}, got ${position}`,
    );
  }
}

/** @param {GuessingResponseRound} round */
function assertRoundNotOver(round) {
  if (!isGuessingResponseRoundOver(round)) {
    return;
  }
  const received = JSON.stringify(round.responses);
  throw new Error(
    `the guessing response round is already over: expected a round with a player to ask, got ${received}`,
  );
}
