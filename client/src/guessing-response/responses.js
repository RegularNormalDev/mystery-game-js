// Ready-made client responses for guessing scenarios. They build test inputs
// only: whether a response is allowed is decided by the engine.
import { ResponseType } from "mystery-game-engine";
import { ownValue } from "../shared/own-value.js";
import { text } from "../shared/texts.js";

/** @typedef {number} Item */
/** @typedef {{ type: string, item?: number }} Response */
/** @typedef {(playerSet: Item[], guess: Item[]) => Response} ClientResponse */

// Global items are numbered from 1, so 0 is in no set.
const OUTSIDE_ITEM = 0;

/** @type {Record<string, ClientResponse>} */
const responseBuilders = {
  valid: (playerSet, guess) => {
    const held = guess.find((item) => playerSet.includes(item));
    return held === undefined
      ? { type: ResponseType.Skip }
      : { type: ResponseType.Show, item: held };
  },
  skip: () => ({ type: ResponseType.Skip }),
  outside: () => ({ type: ResponseType.Show, item: OUTSIDE_ITEM }),
};

/** The response names a user can pass with --response. */
export const RESPONSE_NAMES = Object.keys(responseBuilders);

/**
 * The client's response for a scenario, by name.
 *
 * @example
 * clientResponseFor("valid")([3, 4], [4, 7]); // shows 4
 *
 * @param {string} responseName One of RESPONSE_NAMES.
 * @returns {ClientResponse}
 * @throws {Error} For an unknown name.
 */
export function clientResponseFor(responseName) {
  const builder = ownValue(responseBuilders, responseName);
  if (!builder) {
    throw new Error(
      text("errors.unknownResponse", {
        name: responseName,
        names: RESPONSE_NAMES.join(", "),
      }),
    );
  }
  return builder;
}
