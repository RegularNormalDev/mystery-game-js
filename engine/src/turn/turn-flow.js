// Spec: prototype/deliverable3/interaction4/turn/turn-flow
// The main turns of a match: on each one a player guesses or gives a Final
// Answer, until there is one winner. It also says what each player may know.
import {
  FinalAnswerAction,
  FinalAnswerOutcome,
  outcomeOfFinalAnswer,
  outcomeForRemainingPlayers,
} from "../action/final-answer/final-answer.js";
import {
  GuessAction,
  Hidden,
  guessOutcomeSeenBy,
} from "../action/guess/guess.js";
import {
  MoveSubmitter,
  moveSubmitter,
  startMainAction,
} from "../action/action.js";
import { SubsetKind, findSubset } from "../shared/item-collection.js";
import {
  currentResponder,
  isGuessingResponseRoundOver,
  outcomeOfGuessingResponseRound,
  playGuessingResponseTurn,
  positionsAfter,
  randomResponse,
  startGuessingResponseRound,
} from "./sub-turn.js";

/** @typedef {import("../action/action.js").Action} Action */
/** @typedef {import("../action/action.js").ActionKind} ActionKind */
/** @typedef {import("../shared/item-collection.js").Item} Item */
/** @typedef {import("../shared/item-collection.js").Partition} Partition */
/** @typedef {import("../shared/randomness.js").RandomInteger} RandomInteger */
/** @typedef {import("../action/final-answer/final-answer.js").InvalidFinalAnswer} InvalidFinalAnswer */
/** @typedef {import("../action/guess/guess.js").GuessOutcome} GuessOutcome */
/** @typedef {import("../action/guess/guess.js").InvalidGuess} InvalidGuess */
/** @typedef {import("../action/guessing-response/guessing-response.js").Response} Response */
/** @typedef {import("../action/guessing-response/guessing-response.js").InvalidResponse} InvalidResponse */
/** @typedef {import("./sub-turn.js").GuessingResponseRound} GuessingResponseRound */
/** @typedef {"Active" | "Eliminated" | "Winner"} Status */
/** @typedef {{ position: number, status: Status }} Player */
/**
 * @typedef {object} ChosenAction
 * @property {ActionKind} kind The main action a player picks on their turn.
 * @property {Item[]} move
 */
/**
 * @typedef {object} PlayedTurn
 * @property {Action} action
 * @property {Item[]} move
 * @property {GuessOutcome | "Won" | "Lost"} outcome
 */
/**
 * @typedef {object} Match
 * @property {Player[]} players In position order, from 1 to N.
 * @property {number} currentPosition Whose main turn it is.
 * @property {GuessingResponseRound | null} subTurn The round of the current guess.
 * @property {PlayedTurn[]} playedTurns Every finished main turn, in order.
 */
/**
 * @typedef {object} PlayerView
 * @property {number} position
 * @property {Item[]} playerSet
 * @property {Item[]} globalItemSet
 * @property {number} finalAnswerSetSize
 * @property {Player[]} players
 * @property {number} currentPosition
 * @property {PlayedTurn[]} playedTurns
 * @property {Item[] | "Hidden"} finalAnswerSet Hidden until there is a winner.
 */

export const PlayerStatus = Object.freeze({
  Active: "Active",
  Eliminated: "Eliminated",
  Winner: "Winner",
});

/** A choice that is neither a guess nor a Final Answer. It changes nothing. */
export class InvalidMainAction extends Error {
  /**
   * @example
   * new InvalidMainAction("a main action is a guess or a Final Answer", kind);
   *
   * @param {string} reason
   * @param {ActionKind} kind
   */
  constructor(reason, kind) {
    super(
      `${reason}: expected GuessAction or FinalAnswerAction, got ${JSON.stringify(kind)}`,
    );
    this.name = "InvalidMainAction";
    this.reason = reason;
  }
}

/**
 * Starts a match: every player active and position 1 to play.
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
  return { players, currentPosition: 1, subTurn: null, playedTurns: [] };
}

/**
 * A match is over exactly when its one winner exists.
 *
 * @example
 * isMatchOver(startMatch(3)); // false
 *
 * @param {Match} match
 * @returns {boolean}
 */
export function isMatchOver(match) {
  return match.players.some((player) => player.status === PlayerStatus.Winner);
}

/**
 * @example
 * playerAt(startMatch(3), 2).status; // "Active"
 *
 * @param {Match} match
 * @param {number} position
 * @returns {Player}
 */
export function playerAt(match, position) {
  return match.players[position - 1];
}

/**
 * The player whose main turn it is.
 *
 * @example
 * currentPlayer(startMatch(3)).position; // 1
 *
 * @param {Match} match
 * @returns {Player}
 */
export function currentPlayer(match) {
  return playerAt(match, match.currentPosition);
}

/**
 * Moves the turn to the next active player, going around (D5).
 *
 * @example
 * advanceTurn(startMatch(3)).currentPosition; // 2
 *
 * @param {Match} match Changed in place.
 * @returns {Match}
 */
export function advanceTurn(match) {
  // Always found: a match that is not over has at least 2 active players.
  match.currentPosition = positionsAfter(
    match.currentPosition,
    match.players.length,
  ).find(
    (position) => playerAt(match, position).status === PlayerStatus.Active,
  );
  return match;
}

/**
 * Plays the main action the current player picked.
 *
 * @example
 * playMainAction(match, partition, { kind: GuessAction, move: [5, 7] }, randomInteger);
 *
 * @param {Match} match Changed in place.
 * @param {Partition} partition
 * @param {ChosenAction} chosen
 * @param {RandomInteger} randomInteger Used by the engine for eliminated players.
 * @returns {Match}
 * @throws {InvalidMainAction | InvalidGuess | InvalidFinalAnswer} Before anything changes.
 */
export function playMainAction(match, partition, chosen, randomInteger) {
  if (chosen.kind === GuessAction) {
    return startGuessTurn(match, partition, chosen.move, randomInteger);
  }
  if (chosen.kind === FinalAnswerAction) {
    return playFinalAnswerTurn(match, partition, chosen.move);
  }
  throw new InvalidMainAction(
    "a main action is a guess or a Final Answer",
    chosen.kind,
  );
}

/**
 * Applies the current player's single final answer. A correct one ends the
 * match; an incorrect one eliminates the player and passes the turn.
 *
 * @example
 * playFinalAnswerTurn(startMatch(2), partition, [1, 3]); // incorrect: 2 wins
 *
 * @param {Match} match Changed in place.
 * @param {Partition} partition Handed to final-answer; the match owns no set.
 * @param {Item[]} finalAnswer
 * @returns {Match}
 * @throws {Error} When the match is over or waits for a response.
 * @throws {InvalidFinalAnswer} Before anything changes.
 */
export function playFinalAnswerTurn(match, partition, finalAnswer) {
  const action = startMainTurn(match, FinalAnswerAction);
  const outcome = outcomeOfFinalAnswer(partition, finalAnswer);
  match.playedTurns.push({ action, move: [...finalAnswer], outcome });
  const player = currentPlayer(match);
  if (outcome === FinalAnswerOutcome.Won) {
    player.status = PlayerStatus.Winner;
    // No automatic win for anyone else, so there is never a second winner.
    return match;
  }
  player.status = PlayerStatus.Eliminated;
  crownLastActivePlayer(match);
  return isMatchOver(match) ? match : advanceTurn(match);
}

/**
 * Starts the current player's guess. The main turn then waits until the others
 * have responded; the engine responds at once for eliminated players.
 *
 * @example
 * startGuessTurn(startMatch(3), partition, [5, 7], randomInteger).subTurn;
 *
 * @param {Match} match Changed in place.
 * @param {Partition} partition
 * @param {Item[]} guess
 * @param {RandomInteger} randomInteger
 * @returns {Match}
 * @throws {Error} When the match is over or waits for a response.
 * @throws {InvalidGuess} Before anything changes.
 */
export function startGuessTurn(match, partition, guess, randomInteger) {
  const guessAction = startMainTurn(match, GuessAction);
  match.subTurn = startGuessingResponseRound(
    partition,
    guessAction,
    guess,
    match.players.length,
  );
  return continueGuessTurn(match, partition, randomInteger);
}

/**
 * The response of the player who is asked now.
 *
 * @example
 * respondToGuess(match, partition, { type: "Skip" }, randomInteger);
 *
 * @param {Match} match Changed in place.
 * @param {Partition} partition
 * @param {Response} response
 * @param {RandomInteger} randomInteger
 * @returns {Match}
 * @throws {Error} When nobody has guessed.
 * @throws {InvalidResponse} Before anything changes.
 */
export function respondToGuess(match, partition, response, randomInteger) {
  if (match.subTurn === null) {
    throw new Error(
      `there is no guess to respond to: expected an open sub turn, got ${match.subTurn}`,
    );
  }
  playGuessingResponseTurn(match.subTurn, partition, response);
  return continueGuessTurn(match, partition, randomInteger);
}

/**
 * What one player may know of the match. It holds only copies.
 *
 * @example
 * matchSeenBy(startMatch(3), partition, 1).finalAnswerSet; // "Hidden"
 *
 * @param {Match} match
 * @param {Partition} partition
 * @param {number} viewerPosition
 * @returns {PlayerView}
 * @throws {Error} When the viewer has no Player Set.
 */
export function matchSeenBy(match, partition, viewerPosition) {
  const playerSet = findSubset(partition, SubsetKind.PlayerSet, viewerPosition);
  assertViewer(playerSet, viewerPosition);
  const { items } = findSubset(partition, SubsetKind.FinalAnswerSet);
  return {
    position: viewerPosition,
    playerSet: [...playerSet.items],
    globalItemSet: [...partition.globalItemSet],
    finalAnswerSetSize: items.length,
    players: structuredClone(match.players),
    currentPosition: match.currentPosition,
    playedTurns: match.playedTurns.map((turn) =>
      playedTurnSeenBy(turn, viewerPosition),
    ),
    finalAnswerSet: isMatchOver(match) ? [...items] : Hidden,
  };
}

/**
 * A copy of one turn. The action kind is shared, as it is frozen and is what
 * tells a guess from a Final Answer.
 *
 * @example
 * playedTurnSeenBy(match.playedTurns[0], 2).outcome;
 *
 * @param {PlayedTurn} turn
 * @param {number} viewerPosition
 * @returns {PlayedTurn} Everyone sees a Final Answer and whether it won.
 */
export function playedTurnSeenBy(turn, viewerPosition) {
  const outcome =
    turn.action.kind === GuessAction
      ? guessOutcomeSeenBy(turn.outcome, viewerPosition)
      : turn.outcome;
  return {
    action: { ...turn.action },
    move: [...turn.move],
    outcome: structuredClone(outcome),
  };
}

/**
 * What both main actions check first.
 *
 * @param {Match} match
 * @param {ActionKind} kind
 * @returns {Action}
 */
function startMainTurn(match, kind) {
  assertMatchNotOver(match);
  assertNotWaiting(match);
  const player = currentPlayer(match);
  const isEliminated = player.status === PlayerStatus.Eliminated;
  return startMainAction(kind, player.position, isEliminated);
}

/**
 * Runs after the guess and after each response, until a player must respond or
 * the sub turn is over.
 *
 * @param {Match} match Changed in place.
 * @param {Partition} partition
 * @param {RandomInteger} randomInteger
 * @returns {Match}
 */
function continueGuessTurn(match, partition, randomInteger) {
  while (!isGuessingResponseRoundOver(match.subTurn)) {
    const responder = playerAt(match, currentResponder(match.subTurn));
    const isEliminated = responder.status === PlayerStatus.Eliminated;
    if (moveSubmitter(isEliminated) === MoveSubmitter.Actor) {
      return match;
    }
    const response = randomResponse(match.subTurn, partition, randomInteger);
    playGuessingResponseTurn(match.subTurn, partition, response);
  }
  return finishGuessTurn(match);
}

/**
 * @param {Match} match Changed in place.
 * @returns {Match}
 */
function finishGuessTurn(match) {
  const { guessAction, guess } = match.subTurn;
  const outcome = outcomeOfGuessingResponseRound(match.subTurn);
  match.playedTurns.push({ action: guessAction, move: guess, outcome });
  match.subTurn = null;
  return advanceTurn(match);
}

/** @param {Match} match */
function assertMatchNotOver(match) {
  if (!isMatchOver(match)) {
    return;
  }
  const received = JSON.stringify(match.players);
  throw new Error(
    `the match is already over: expected a match with no Winner, got ${received}`,
  );
}

/** @param {Match} match */
function assertNotWaiting(match) {
  if (match.subTurn === null) {
    return;
  }
  const received = JSON.stringify(match.subTurn.guess);
  throw new Error(
    `the main turn waits for the responses: expected no open sub turn, got one for ${received}`,
  );
}

/**
 * @param {object | null} playerSet
 * @param {number} viewerPosition
 */
function assertViewer(playerSet, viewerPosition) {
  if (playerSet === null) {
    throw new Error(
      `the viewer has no Player Set: expected a player of this match, got position ${viewerPosition}`,
    );
  }
}

/** @param {Match} match */
function crownLastActivePlayer(match) {
  const active = match.players.filter(
    (player) => player.status === PlayerStatus.Active,
  );
  if (outcomeForRemainingPlayers(active.length) === FinalAnswerOutcome.Won) {
    active[0].status = PlayerStatus.Winner;
  }
}
