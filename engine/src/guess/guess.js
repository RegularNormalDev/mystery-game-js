// Spec: prototype/deliverable3/interaction3/guess
// Checks a player's guess, asks the others to respond and says who may know
// what. It never reads the items of the Final Answer Set or of a Player Set,
// so an outcome cannot reveal them.
import {
  GuessingResponseAction,
  ResponseType,
} from "../guessing-response/guessing-response.js";
import { ActionOrigin, requiredActions } from "../shared/action.js";
import {
  SubsetKind,
  findSubset,
  validateItems,
} from "../shared/item-collection.js";
import { isInvalid } from "../shared/verdict.js";

/** @typedef {import("../shared/action.js").Action} Action */
/** @typedef {import("../shared/item-collection.js").Item} Item */
/** @typedef {import("../shared/item-collection.js").Partition} Partition */
/** @typedef {import("../guessing-response/guessing-response.js").Response} Response */
/** @typedef {{ position: number, response: Response }} PlayerResponse */
/**
 * @typedef {object} GuessOutcome
 * @property {number} guesserPosition
 * @property {Item[]} guess
 * @property {number[]} skippedBy
 * @property {number | null} shownBy Null when everyone skipped.
 * @property {Item | "Hidden" | null} shownItem Null when everyone skipped.
 */

/** Making a guess: a main action that requires the others to respond. */
export const GuessAction = Object.freeze({
  origin: ActionOrigin.Main,
  requires: GuessingResponseAction,
});

/** What a player sees instead of an item they may not know. */
export const Hidden = "Hidden";

/** A guess that cannot be made. It changes nothing, and nobody is asked. */
export class InvalidGuess extends Error {
  /**
   * @example
   * new InvalidGuess("duplicate item", [3, 3], 2).reason; // "duplicate item"
   *
   * @param {string} reason
   * @param {Item[]} guess
   * @param {number} expectedSize
   */
  constructor(reason, guess, expectedSize) {
    const received = JSON.stringify(guess);
    super(
      `${reason}: expected ${expectedSize} distinct global items, got ${received}`,
    );
    this.name = "InvalidGuess";
    this.reason = reason;
  }
}

/**
 * Checks a guess: distinct global items, as many as the Final Answer Set has.
 *
 * @example
 * acceptGuess(partition, [3, 7]); // [3, 7] when there are 2 items to guess
 *
 * @param {Partition} partition
 * @param {Item[]} guess
 * @returns {Item[]} The accepted guess.
 * @throws {Error} When the partition has no Final Answer Set.
 * @throws {InvalidGuess} When the guess breaks an item rule or the size.
 */
export function acceptGuess(partition, guess) {
  const finalAnswerSet = findSubset(partition, SubsetKind.FinalAnswerSet);
  assertFinalAnswerSet(finalAnswerSet, partition);

  const { length } = finalAnswerSet.items;
  const reason = guessFault(partition.globalItemSet, guess, length);
  if (reason !== null) {
    throw new InvalidGuess(reason, guess, length);
  }
  return guess;
}

/**
 * The responses a guess asks for, from every player but the guesser.
 *
 * @example
 * requiredResponses(partition, guessAction, [3, 7], [1, 2, 3]);
 *
 * @param {Partition} partition
 * @param {Action} guessAction
 * @param {Item[]} guess
 * @param {number[]} positions Every player in sub turn order, eliminated ones included.
 * @returns {Action[]}
 * @throws {InvalidGuess} Before anyone is asked.
 */
export function requiredResponses(partition, guessAction, guess, positions) {
  acceptGuess(partition, guess);
  return requiredActions(guessAction, positions);
}

/**
 * What a guess gets back, once its sub turn is over. The full outcome stays
 * inside the engine: give players what guessOutcomeSeenBy returns.
 *
 * @example
 * outcomeOfGuess(guessAction, [3, 7], required, [
 *   { position: 1, response: { type: "Show", item: 3 } },
 * ]).shownBy; // 1
 *
 * @param {Action} guessAction
 * @param {Item[]} guess
 * @param {Action[]} required From requiredResponses.
 * @param {PlayerResponse[]} responses In the order given.
 * @returns {GuessOutcome}
 * @throws {Error} When the responses are not one whole sub turn.
 */
export function outcomeOfGuess(guessAction, guess, required, responses) {
  const shown = responses.find(
    ({ response }) => response.type === ResponseType.Show,
  );
  assertWholeSubTurn(required, responses, shown);

  return {
    guesserPosition: guessAction.actorPosition,
    guess: [...guess],
    skippedBy: responses
      .filter(({ response }) => response.type === ResponseType.Skip)
      .map(({ position }) => position),
    shownBy: shown?.position ?? null,
    shownItem: shown?.response.item ?? null,
  };
}

/**
 * Only the guesser and the player who showed an item know which one it was.
 *
 * @example
 * guessOutcomeSeenBy(outcome, 1).shownItem; // "Hidden" when 2 asked and 3 showed
 *
 * @param {GuessOutcome} outcome
 * @param {number} viewerPosition
 * @returns {GuessOutcome} A copy with the item hidden, or the outcome itself.
 */
export function guessOutcomeSeenBy(outcome, viewerPosition) {
  const { shownBy, guesserPosition } = outcome;
  if (shownBy === null || [guesserPosition, shownBy].includes(viewerPosition)) {
    return outcome;
  }
  return { ...outcome, shownItem: Hidden };
}

/**
 * @param {Item[]} globalItemSet
 * @param {Item[]} guess
 * @param {number} expectedSize
 * @returns {string | null} The first rule the guess breaks.
 */
function guessFault(globalItemSet, guess, expectedSize) {
  const check = validateItems(globalItemSet, guess, "guess");
  if (isInvalid(check)) {
    return check.reason;
  }
  if (guess.length !== expectedSize) {
    return "size differs from the Final Answer Set";
  }
  return null;
}

/**
 * Nobody is left out, the guesser never responds and one item at most is shown.
 *
 * @param {Action[]} required
 * @param {PlayerResponse[]} responses
 * @param {PlayerResponse | undefined} shown The first response that shows.
 */
function assertWholeSubTurn(required, responses, shown) {
  const inOrder = responses.every(
    ({ position }, index) => required[index]?.actorPosition === position,
  );
  const received = JSON.stringify(responses);
  const ordered = "respondedBy is the start of responders, in order";
  assertThat(inOrder, ordered, received);
  assertThat(
    shown === undefined || shown === responses.at(-1),
    "shown is none or shown is the last of responses",
    received,
  );
  assertThat(
    shown !== undefined || responses.length === required.length,
    "shown is not none or size(responses) is equal to size(responders)",
    received,
  );
}

/**
 * @param {boolean} holds
 * @param {string} expected
 * @param {string} received
 */
function assertThat(holds, expected, received) {
  if (!holds) {
    throw new Error(`expected ${expected}, got responses ${received}`);
  }
}

/**
 * @param {object | null} finalAnswerSet
 * @param {Partition} partition
 */
function assertFinalAnswerSet(finalAnswerSet, partition) {
  if (finalAnswerSet !== null) {
    return;
  }
  const received = JSON.stringify(partition.subsets);
  throw new Error(
    `the partition has no Final Answer Set: expected a FinalAnswerSet subset, got ${received}`,
  );
}
