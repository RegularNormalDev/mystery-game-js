// Spec: prototype/deliverable3/interaction1/guessing-response
// How a player may respond to a guess. Who responds, and when, is decided
// elsewhere.
import { ActionOrigin } from "../shared/action.js";
import {
  SubsetKind,
  findSubset,
  validateItems,
} from "../shared/item-collection.js";
import { isInvalid } from "../shared/verdict.js";

/** @typedef {import("../shared/item-collection.js").Item} Item */
/** @typedef {import("../shared/item-collection.js").Partition} Partition */
/**
 * @typedef {object} Response
 * @property {"Show" | "Skip"} type
 * @property {Item} [item] Only for Show, so only one item can ever be shown.
 */

/** Responding to a guess: a chained action that requires nothing next. */
export const GuessingResponseAction = Object.freeze({
  origin: ActionOrigin.Chained,
  requires: null,
});

export const ResponseType = Object.freeze({ Show: "Show", Skip: "Skip" });

/** A guess that cannot be answered. It changes nothing. */
export class InvalidGuess extends Error {
  /**
   * @example
   * new InvalidGuess("duplicate item", [3, 3]).reason; // "duplicate item"
   *
   * @param {string} reason
   * @param {Item[]} guess
   */
  constructor(reason, guess) {
    const received = JSON.stringify(guess);
    super(
      `${reason}: expected some but not all of the global items, each once, got ${received}`,
    );
    this.name = "InvalidGuess";
    this.reason = reason;
  }
}

/** A response the rules do not allow. It changes nothing. */
export class InvalidResponse extends Error {
  /**
   * @example
   * new InvalidResponse("a matching item must be shown", { type: "Skip" }, [4]);
   *
   * @param {string} reason
   * @param {Response} response
   * @param {Item[]} matching
   */
  constructor(reason, response, matching) {
    const allowed = JSON.stringify(allowedResponses(matching));
    const received = JSON.stringify(response);
    super(`${reason}: expected one of ${allowed}, got ${received}`);
    this.name = "InvalidResponse";
    this.reason = reason;
  }
}

/**
 * The guessed items that the responder holds.
 *
 * @example
 * matchingItems(partition, 1, [1, 4]); // [4] when player 1 holds 3 4 5
 *
 * @param {Partition} partition
 * @param {number} responderPosition
 * @param {Item[]} guess Not added to the partition, so it may hold any item.
 * @returns {Item[]}
 * @throws {Error} When the responder holds no Player Set.
 * @throws {InvalidGuess} When the guess breaks the item rules of a subset.
 */
export function matchingItems(partition, responderPosition, guess) {
  const playerSet = findSubset(
    partition,
    SubsetKind.PlayerSet,
    responderPosition,
  );
  assertPlayerSet(playerSet, responderPosition);

  const check = validateItems(partition.globalItemSet, guess, "guess");
  if (isInvalid(check)) {
    throw new InvalidGuess(check.reason, guess);
  }
  return guess.filter((item) => playerSet.items.includes(item));
}

/**
 * With no match the responder must skip; otherwise one match must be shown.
 *
 * @example
 * allowedResponses([]); // [{ type: "Skip" }]
 *
 * @param {Item[]} matching
 * @returns {Response[]} One entry means the responder has no choice.
 */
export function allowedResponses(matching) {
  if (matching.length === 0) {
    return [{ type: ResponseType.Skip }];
  }
  return matching.map((item) => ({ type: ResponseType.Show, item }));
}

/**
 * Checks the responder's choice. The choice itself is an input.
 *
 * @example
 * acceptResponse(partition, 1, [1, 4], { type: "Show", item: 4 });
 *
 * @param {Partition} partition
 * @param {number} responderPosition
 * @param {Item[]} guess
 * @param {Response} response
 * @returns {Response} The accepted response.
 * @throws {InvalidGuess} When the guess cannot be answered.
 * @throws {InvalidResponse} When the rules do not allow the response.
 */
export function acceptResponse(partition, responderPosition, guess, response) {
  const matching = matchingItems(partition, responderPosition, guess);
  const accepted = allowedResponses(matching).find(
    (allowed) =>
      allowed.type === response.type && allowed.item === response.item,
  );
  if (accepted) {
    return accepted;
  }
  throw new InvalidResponse(
    refusalReason(matching, response),
    response,
    matching,
  );
}

/**
 * @param {Item[]} matching
 * @param {Response} response A refused one.
 * @returns {string}
 */
function refusalReason(matching, response) {
  if (matching.length === 0) {
    return "no matching item: the response must be Skip";
  }
  if (response.type === ResponseType.Skip) {
    return "a matching item must be shown";
  }
  return "only a matching item can be shown";
}

/**
 * @param {object | null} playerSet
 * @param {number} position
 */
function assertPlayerSet(playerSet, position) {
  if (playerSet !== null) {
    return;
  }
  throw new Error(
    `the responder has no Player Set: expected a PlayerSet owned by position ${position}, got none`,
  );
}
