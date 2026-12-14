// Spec: prototype/deliverable2/interaction4/turn-flow
import {
  AnswerOutcome,
  resolveFinalAnswer,
  resolveLastRemaining,
} from "./final-answer.js";
import { ResponseType, respondToGuess } from "./guessing-response.js";

/** @typedef {import("./item-collection.js").Item} Item */
/** @typedef {import("./item-collection.js").Partition} Partition */
/** @typedef {import("./final-answer.js").InvalidFinalAnswer} InvalidFinalAnswer */
/** @typedef {import("./guessing-response.js").Response} Response */
/** @typedef {import("./guessing-response.js").InvalidGuess} InvalidGuess */
/** @typedef {import("./guessing-response.js").InvalidResponse} InvalidResponse */
/**
 * @typedef {object} GuessingRound
 * @property {Match} match Used only for the turn order.
 * @property {Item[]} guess
 * @property {number | null} shownBy Position that showed an item.
 * @property {Item | null} shownItem
 */
/** @typedef {"Active" | "Eliminated" | "Winner"} Status */
/** @typedef {{ position: number, status: Status }} Player */
/**
 * @typedef {object} Match
 * @property {Player[]} players In position order, from 1 to N.
 * @property {number | null} currentPosition Null once no later player can act.
 */

export const PlayerStatus = Object.freeze({
  Active: "Active",
  Eliminated: "Eliminated",
  Winner: "Winner",
});

/**
 * Creates a match with every player active and position 1 to play.
 *
 * @example
 * startMatch(3).currentPosition; // 1
 *
 * @param {number} playerCount At least 2.
 * @returns {Match}
 * @throws {Error} With fewer than 2 players.
 */
export function startMatch(playerCount) {
  if (playerCount < 2) {
    throw new Error(
      `at least 2 players are needed: expected a count of 2 or more, got ${playerCount}`,
    );
  }
  const players = Array.from({ length: playerCount }, (_, index) => ({
    position: index + 1,
    status: PlayerStatus.Active,
  }));
  return { players, currentPosition: 1 };
}

/**
 * The player whose turn it is.
 *
 * @example
 * currentPlayer(startMatch(3)).position; // 1
 *
 * @param {Match} match
 * @returns {Player | undefined} Undefined past the last position.
 */
export function currentPlayer(match) {
  return match.players.find(
    (player) => player.position === match.currentPosition,
  );
}

/**
 * Moves the turn to the next active player, never backwards or around (D5).
 *
 * @example
 * advance(startMatch(3)).currentPosition; // 2
 *
 * @param {Match} match Changed in place.
 * @returns {Match}
 */
export function advance(match) {
  // Without this, a null position would compare as 0 and wrap around.
  if (match.currentPosition === null) {
    return match;
  }
  const next = match.players.find(
    (player) =>
      player.position > match.currentPosition &&
      player.status === PlayerStatus.Active,
  );
  match.currentPosition = next?.position ?? null;
  return match;
}

/**
 * A match is over exactly when its one winner exists.
 *
 * @example
 * isOver(startMatch(3)); // false
 *
 * @param {Match} match
 * @returns {boolean}
 */
export function isOver(match) {
  return match.players.some((player) => player.status === PlayerStatus.Winner);
}

/**
 * Applies the current player's single final answer. A correct one ends the
 * match; a wrong one eliminates the player and passes the turn.
 *
 * @example
 * playTurn(startMatch(2), partition, [1, 3]); // a wrong answer: 2 wins
 *
 * @param {Match} match Changed in place.
 * @param {Partition} partition Handed to final-answer; the match owns no set.
 * @param {Item[]} finalAnswer
 * @returns {Match}
 * @throws {Error} When the match is already over.
 * @throws {InvalidFinalAnswer} Before any status changes.
 */
export function playTurn(match, partition, finalAnswer) {
  assertNotOver(match);

  const outcome = resolveFinalAnswer(partition, finalAnswer);
  const player = currentPlayer(match);
  if (outcome === AnswerOutcome.Won) {
    player.status = PlayerStatus.Winner;
    // No automatic win for anyone else, so there is never a second winner.
    return match;
  }
  player.status = PlayerStatus.Eliminated;
  crownLastRemaining(match);
  return advance(match);
}

/**
 * Starts a round to respond to a given guess, apart from any final-answer
 * match. No player owns the guess.
 *
 * @example
 * startGuessingRound(3, [4, 7]).match.currentPosition; // 1
 *
 * @param {number} playerCount At least 2.
 * @param {Item[]} guess Checked at the first response.
 * @returns {GuessingRound}
 * @throws {Error} With fewer than 2 players.
 */
export function startGuessingRound(playerCount, guess) {
  return {
    match: startMatch(playerCount),
    guess: [...guess],
    shownBy: null,
    shownItem: null,
  };
}

/**
 * A round ends at the first shown item, or after the last player.
 *
 * @example
 * isGuessingRoundOver(startGuessingRound(3, [4])); // false
 *
 * @param {GuessingRound} round
 * @returns {boolean}
 */
export function isGuessingRoundOver(round) {
  return round.shownBy !== null || round.match.currentPosition === null;
}

/**
 * Applies the current player's response. A skip passes the turn.
 *
 * @example
 * playGuessTurn(round, partition, { type: "Skip" });
 *
 * @param {GuessingRound} round Changed in place.
 * @param {Partition} partition Holds the Player Sets.
 * @param {Response} response
 * @returns {GuessingRound}
 * @throws {Error} When the round is over or the player has no Player Set.
 * @throws {InvalidGuess | InvalidResponse} Before anything changes.
 */
export function playGuessTurn(round, partition, response) {
  assertRoundNotOver(round);

  const { position } = currentPlayer(round.match);
  const accepted = respondToGuess(partition, position, round.guess, response);
  if (accepted.type === ResponseType.Show) {
    round.shownBy = position;
    round.shownItem = accepted.item;
  } else {
    // playTurn is never called, so everyone stays Active and is asked once.
    advance(round.match);
  }
  return round;
}

/** @param {GuessingRound} round */
function assertRoundNotOver(round) {
  if (!isGuessingRoundOver(round)) {
    return;
  }
  const received = JSON.stringify(round);
  throw new Error(
    `the guessing round is already over: expected a round with a player to ask, got ${received}`,
  );
}

/** @param {Match} match */
function assertNotOver(match) {
  if (!isOver(match)) {
    return;
  }
  const received = JSON.stringify(match.players);
  throw new Error(
    `the match is already over: expected a match with no Winner, got ${received}`,
  );
}

/** @param {Match} match */
function crownLastRemaining(match) {
  const remaining = match.players.filter(
    (player) => player.status === PlayerStatus.Active,
  );
  if (resolveLastRemaining(remaining.length) === AnswerOutcome.Won) {
    remaining[0].status = PlayerStatus.Winner;
  }
}
