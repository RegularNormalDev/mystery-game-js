// A client and opponents for whole matches. Opponents guess 9 10 unless the
// script says otherwise, so everyone skips.
import { FinalAnswerAction } from "../../src/action/final-answer/final-answer.js";
import { GuessAction } from "../../src/action/guess/guess.js";
import { show, skip } from "./player-sets.js";

export const clientGuess = (move) => ({ kind: GuessAction, move });
export const clientAnswer = (move) => ({ kind: FinalAnswerAction, move });

export const opponentAnswer = (items) => ({ kindDraw: 1, items });
export const opponentGuess = (items) => ({ kindDraw: 2, items });

export const showFirst = (view, guess) => {
  const item = guess.find((guessed) => view.playerSet.includes(guessed));
  return item === undefined ? skip : show(item);
};

/**
 * A client that plays the listed actions, then keeps guessing the first items.
 * `views` holds what it got on each of its turns.
 */
export function matchClient(actions, clientResponseFor) {
  const script = [...actions];
  const views = [];
  const clientActionFor = (view) => {
    views.push(view);
    // A scripted match ends long before this; without it a bug would hang.
    if (views.length > 1000) {
      throw new Error("the match does not end: expected a winner, got none");
    }
    const first = view.globalItemSet.slice(0, view.finalAnswerSetSize);
    return script.shift() ?? clientGuess(first);
  };
  return { clientActionFor, clientResponseFor, views };
}

/**
 * Lowest values, except for the opponents' turns: each draws its kind from 1 to
 * 5, then an index per item. With lowest values before it, an item is drawn as
 * its value less 1. The turns start once the client has been asked: distributing
 * the items also draws from 1 to 5.
 */
export class OpponentScript {
  #turns;
  #draws = [];
  #started = false;

  constructor(turns) {
    this.#turns = [...turns];
  }

  randomInteger = (low, high) => {
    if (this.#started && low === 1 && high === 5) {
      return this.#startTurn();
    }
    return this.#draws.shift() ?? low;
  };

  /** Wraps the client, which always plays first. */
  startWith(client) {
    const clientActionFor = (view) => {
      this.#started = true;
      return client.clientActionFor(view);
    };
    return { ...client, clientActionFor };
  }

  #startTurn() {
    const fallback = opponentGuess([9, 10]);
    const { kindDraw, items } = this.#turns.shift() ?? fallback;
    this.#draws = items.map((item) => item - 1);
    return kindDraw;
  }
}
