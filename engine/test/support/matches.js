// Plays the moves of a match test without spelling out every response.
import { GuessAction } from "../../src/action/guess/guess.js";
import {
  allowedResponses,
  matchingItems,
} from "../../src/action/guessing-response/guessing-response.js";
import { currentResponder } from "../../src/turn/sub-turn.js";
import { playMainAction, respondToGuess } from "../../src/turn/turn-flow.js";

const lowest = (low) => low;

/** The current player guesses, and each asked player shows their first match. */
export function guessTurn(match, partition, guess) {
  const chosen = { kind: GuessAction, move: guess };
  playMainAction(match, partition, chosen, lowest);
  while (match.subTurn !== null) {
    const position = currentResponder(match.subTurn);
    const matching = matchingItems(partition, position, guess);
    const [response] = allowedResponses(matching);
    respondToGuess(match, partition, response, lowest);
  }
  return match;
}
