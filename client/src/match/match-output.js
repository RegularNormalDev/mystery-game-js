// Plain-text formatting of a match's turns.
import { GuessAction, Hidden } from "mystery-game-engine";

import { formatItems } from "../shared/formatting.js";
import { text } from "../shared/texts.js";

/** @typedef {NonNullable<import("./replay.js").MatchResult["playedTurns"]>[number]} PlayedTurn */

/**
 * One finished turn, as the player who looks at it may know it.
 *
 * @example
 * formatTurn(view.playedTurns[0]); // "Player 1 guesses 1 2 3: player 2 shows 3"
 *
 * @param {PlayedTurn} turn
 * @returns {string}
 */
export function formatTurn({ action, move, outcome }) {
  const position = action.actorPosition;
  const items = formatItems(move);
  if (action.kind !== GuessAction) {
    return text("match.answerTurn", { position, items, outcome });
  }
  const responses = formatResponses(outcome).join(", ");
  return text("match.guessTurn", { position, items, responses });
}

/**
 * @param {{ skippedBy: number[], shownBy: number | null, shownItem: number | string | null }} outcome
 * @returns {string[]}
 */
function formatResponses({ skippedBy, shownBy, shownItem }) {
  const skips = skippedBy.map((position) => text("match.skips", { position }));
  if (shownBy === null) {
    return skips;
  }
  const key = shownItem === Hidden ? "match.showsHidden" : "match.shows";
  return [...skips, text(key, { position: shownBy, item: shownItem })];
}
