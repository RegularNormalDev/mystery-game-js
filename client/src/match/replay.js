// The engine's connected-config asks for the client's moves through functions
// that cannot wait for typing. So the match is run again from the same seed
// with the moves so far, and stops at the first move not made yet.
import { runMatchScenario } from "mystery-game-engine";

import { createRandomSource } from "../shared/random-source.js";

/** @typedef {import("../shared/round/guess-round.js").RoundSizes} RoundSizes */
/** @typedef {ReturnType<typeof runMatchScenario>} MatchResult */
/** @typedef {NonNullable<MatchResult["seenBy"]>[number]} PlayerView */
/** @typedef {Parameters<typeof runMatchScenario>[0]} MatchConfig */
/** @typedef {ReturnType<MatchConfig["clientActionFor"]> | ReturnType<MatchConfig["clientResponseFor"]>} ClientMove */
/**
 * @typedef {object} MoveRequest
 * @property {PlayerView} view What the client may know now.
 * @property {number[] | null} guess The guess to respond to; null on their own turn.
 */

class MoveNeeded extends Error {
  /** @param {MoveRequest} request */
  constructor(request) {
    super("the client has not made this move yet");
    this.request = request;
  }
}

/**
 * @example
 * const { request } = replayMatch(sizes, 7, []); // the client's first turn
 *
 * @param {RoundSizes} sizes
 * @param {number} seed
 * @param {ClientMove[]} moves The client's, in the order they were made.
 * @returns {{ request?: MoveRequest, result?: MatchResult }} The next move to
 *   make, or how the match ended or why the last move was refused.
 */
export function replayMatch(sizes, seed, moves) {
  const nextMove = movesInOrder(moves);
  const config = {
    ...sizes,
    clientActionFor: (view) => nextMove(view, null),
    clientResponseFor: nextMove,
  };
  try {
    return { result: runMatchScenario(config, createRandomSource(seed)) };
  } catch (error) {
    if (!(error instanceof MoveNeeded)) {
      throw error;
    }
    return { request: error.request };
  }
}

/**
 * Hands the engine the moves made so far, one each time it asks.
 *
 * @param {ClientMove[]} moves
 * @returns {(view: PlayerView, guess: number[] | null) => ClientMove}
 * @throws {MoveNeeded} From the returned function, when none is left.
 */
function movesInOrder(moves) {
  let made = 0;
  return (view, guess) => {
    if (made === moves.length) {
      throw new MoveNeeded({ view, guess });
    }
    made += 1;
    return moves[made - 1];
  };
}
