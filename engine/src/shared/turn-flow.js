// Spec: prototype/deliverable3/interaction3/turn-flow
import {
  FinalAnswerOutcome,
  outcomeOfFinalAnswer,
  outcomeForRemainingPlayers,
} from "../final-answer/final-answer.js";
import {
  ResponseType,
  acceptResponse,
} from "../guessing-response/guessing-response.js";
import { outcomeOfGuess, requiredResponses } from "../guess/guess.js";

/** @typedef {import("./action.js").Action} Action */
/** @typedef {import("../guess/guess.js").PlayerResponse} PlayerResponse */
/** @typedef {import("../guess/guess.js").GuessOutcome} GuessOutcome */
/** @typedef {import("../guess/guess.js").InvalidGuess} InvalidGuess */
/** @typedef {import("./item-collection.js").Item} Item */
/** @typedef {import("./item-collection.js").Partition} Partition */
/** @typedef {import("../final-answer/final-answer.js").InvalidFinalAnswer} InvalidFinalAnswer */
/** @typedef {import("../guessing-response/guessing-response.js").Response} Response */
/** @typedef {import("../guessing-response/guessing-response.js").InvalidResponse} InvalidResponse */
/**
 * @typedef {object} GuessingResponseRound
 * @property {Action} guessAction
 * @property {Item[]} guess
 * @property {Action[]} required The responses the guess asks for, in order.
 * @property {PlayerResponse[]} responses One for each player who has responded.
 */
/** @typedef {"Active" | "Eliminated" | "Winner"} Status */
/** @typedef {{ position: number, status: Status }} Player */
/**
 * @typedef {object} TurnOrder
 * @property {Player[]} players In position order, from 1 to N.
 * @property {number | null} currentPosition Null once no later player can act.
 */

export const FinalAnswerPlayerStatus = Object.freeze({
  Active: "Active",
  Eliminated: "Eliminated",
  Winner: "Winner",
});

/**
 * The turn order both flows use: every player active and position 1 to play.
 *
 * @example
 * startTurnOrder(3).currentPosition; // 1
 *
 * @param {number} playerCount At least 2.
 * @returns {TurnOrder}
 * @throws {Error} With fewer than 2 players.
 */
export function startTurnOrder(playerCount) {
  if (playerCount < 2) {
    throw new Error(
      `at least 2 players are needed: expected a count of 2 or more, got ${playerCount}`,
    );
  }
  const players = Array.from({ length: playerCount }, (_, index) => ({
    position: index + 1,
    status: FinalAnswerPlayerStatus.Active,
  }));
  return { players, currentPosition: 1 };
}

/**
 * Starts a match that ends when a player wins.
 *
 * @example
 * startFinalAnswerMatch(3).currentPosition; // 1
 *
 * @param {number} playerCount At least 2.
 * @returns {TurnOrder}
 * @throws {Error} With fewer than 2 players.
 */
export function startFinalAnswerMatch(playerCount) {
  return startTurnOrder(playerCount);
}

/**
 * The player whose turn it is.
 *
 * @example
 * currentPlayer(startTurnOrder(3)).position; // 1
 *
 * @param {TurnOrder} turns
 * @returns {Player | null} Null past the last position.
 */
export function currentPlayer(turns) {
  return (
    turns.players.find((player) => player.position === turns.currentPosition) ??
    null
  );
}

/**
 * Moves the turn to the next active player, never backwards or around (D5).
 *
 * @example
 * advanceTurn(startTurnOrder(3)).currentPosition; // 2
 *
 * @param {TurnOrder} turns Changed in place.
 * @returns {TurnOrder}
 */
export function advanceTurn(turns) {
  // Without this, a null position would compare as 0 and wrap around.
  if (turns.currentPosition === null) {
    return turns;
  }
  const next = turns.players.find(
    (player) =>
      player.position > turns.currentPosition &&
      player.status === FinalAnswerPlayerStatus.Active,
  );
  turns.currentPosition = next?.position ?? null;
  return turns;
}

/**
 * A match is over exactly when its one winner exists.
 *
 * @example
 * isFinalAnswerMatchOver(startFinalAnswerMatch(3)); // false
 *
 * @param {TurnOrder} match
 * @returns {boolean}
 */
export function isFinalAnswerMatchOver(match) {
  return match.players.some(
    (player) => player.status === FinalAnswerPlayerStatus.Winner,
  );
}

/**
 * Applies the current player's single final answer. A correct one ends the
 * match; a wrong one eliminates the player and passes the turn.
 *
 * @example
 * playFinalAnswerTurn(startFinalAnswerMatch(2), partition, [1, 3]); // a wrong answer: 2 wins
 *
 * @param {TurnOrder} match Changed in place.
 * @param {Partition} partition Handed to final-answer; the match owns no set.
 * @param {Item[]} finalAnswer
 * @returns {TurnOrder}
 * @throws {Error} When the match is already over.
 * @throws {InvalidFinalAnswer} Before any status changes.
 */
export function playFinalAnswerTurn(match, partition, finalAnswer) {
  assertFinalAnswerMatchNotOver(match);

  const outcome = outcomeOfFinalAnswer(partition, finalAnswer);
  const player = currentPlayer(match);
  if (outcome === FinalAnswerOutcome.Won) {
    player.status = FinalAnswerPlayerStatus.Winner;
    // No automatic win for anyone else, so there is never a second winner.
    return match;
  }
  player.status = FinalAnswerPlayerStatus.Eliminated;
  crownLastActivePlayer(match);
  return advanceTurn(match);
}

/**
 * The sub turn of one guess: the others respond, one at a time, from the player
 * after the guesser and going around once. It is apart from any match.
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
  assertGuessingResponseRoundNotOver(round);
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
 * Every position, starting after this one and going around once. It ends with
 * this one: guess leaves the guesser out of who must respond.
 *
 * @param {number} position From 1 to the player count.
 * @param {number} playerCount At least 2.
 * @returns {number[]}
 */
function positionsAfter(position, playerCount) {
  assertPositionInRound(position, playerCount);
  return Array.from(
    { length: playerCount },
    (_, index) => ((position + index) % playerCount) + 1,
  );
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
function assertGuessingResponseRoundNotOver(round) {
  if (!isGuessingResponseRoundOver(round)) {
    return;
  }
  const received = JSON.stringify(round.responses);
  throw new Error(
    `the guessing response round is already over: expected a round with a player to ask, got ${received}`,
  );
}

/** @param {TurnOrder} match */
function assertFinalAnswerMatchNotOver(match) {
  if (!isFinalAnswerMatchOver(match)) {
    return;
  }
  const received = JSON.stringify(match.players);
  throw new Error(
    `the match is already over: expected a match with no Winner, got ${received}`,
  );
}

/** @param {TurnOrder} match */
function crownLastActivePlayer(match) {
  const active = match.players.filter(
    (player) => player.status === FinalAnswerPlayerStatus.Active,
  );
  if (outcomeForRemainingPlayers(active.length) === FinalAnswerOutcome.Won) {
    active[0].status = FinalAnswerPlayerStatus.Winner;
  }
}
