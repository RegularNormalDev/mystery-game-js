// What the two flows with a guess have in common: their sizes and what is
// printed about a finished round.
import { isInvalid, validateSetSizes } from "mystery-game-engine";

import {
  DEBUG_FIELD,
  GLOBAL_FIELD,
  PLAYERS_FIELD,
  SEED_FIELD,
} from "../menu/flow-screen.js";
import { formatItems } from "../formatting.js";
import { text } from "../texts.js";

/**
 * @typedef {object} RoundSizes
 * @property {number} globalSize
 * @property {number} playerCount
 * @property {number} finalAnswerSetSize
 * @property {number} playerSetSize
 */
/** @typedef {{ subsets: { ownerPosition: number | null, items: number[] }[], remainingItemSet: number[] }} RoundSets */

/** The menu settings of a flow with a guess. */
export const GUESS_ROUND_FIELDS = [
  GLOBAL_FIELD,
  PLAYERS_FIELD,
  {
    name: "final-answer-set",
    label: text("vocabulary.finalAnswerSet"),
    min: 0,
  },
  { name: "player-set", label: text("vocabulary.playerSet"), min: 0 },
  SEED_FIELD,
  DEBUG_FIELD,
];

/**
 * The sizes of a round, or why the engine cannot play it.
 *
 * @example
 * const sizes = readRoundSizes(options, terminal); // null after "Cannot play: …"
 *
 * @param {import("../command-line/arguments.js").CommandOptions} options
 * @param {import("../../commands.js").Terminal} terminal
 * @returns {RoundSizes | null} Null when the engine rejects the sizes.
 */
export function readRoundSizes(options, terminal) {
  const sizes = {
    globalSize: options.global,
    playerCount: options.players,
    finalAnswerSetSize: options["final-answer-set"],
    playerSetSize: options["player-set"],
  };
  const check = validateSetSizes(sizes);
  if (isInvalid(check)) {
    terminal.print(text("play.cannotPlay", { reason: check.reason }));
    return null;
  }
  return sizes;
}

/**
 * Prints the Global Item Set and the client's own set, the only one they see.
 *
 * @example
 * announceOwnSet(partition, 1, "guess.youArePlayer", terminal);
 *
 * @param {RoundSets & { globalItemSet: number[] }} partition
 * @param {number} position The client's.
 * @param {string} key The sentence that says which player they are.
 * @param {import("../../commands.js").Terminal} terminal
 */
export function announceOwnSet(partition, position, key, terminal) {
  const playerSets = partition.subsets.slice(1);
  const { items } = playerSets.find(
    ({ ownerPosition }) => ownerPosition === position,
  );
  const all = formatItems(partition.globalItemSet);
  terminal.print(text("play.globalItemSet", { items: all }));
  terminal.print(
    text(key, { players: playerSets.length, own: formatItems(items) }),
  );
}

/**
 * What is to be guessed, what each player holds and what was not distributed.
 *
 * @example
 * formatSets(partition); // ["Final Answer Set: 5", "Player 1 set: 3 7", ..., "Remaining Item Set: 2"]
 *
 * @param {RoundSets} partition Its first subset is the Final Answer Set.
 * @returns {string[]}
 */
export function formatSets(partition) {
  const [finalAnswerSet, ...playerSets] = partition.subsets;
  const finalAnswer = text("finalAnswer.answerSet", {
    items: formatItems(finalAnswerSet.items),
  });
  const held = playerSets.map(({ ownerPosition, items }) =>
    text("play.playerSet", {
      position: ownerPosition,
      items: formatItems(items),
    }),
  );
  const remaining = formatItems(partition.remainingItemSet);
  return [finalAnswer, ...held, text("play.remaining", { items: remaining })];
}

/**
 * @example
 * formatShown(2, 7); // "Shown: 7 by player 2"
 *
 * @param {number | null} shownBy Null when everyone skipped.
 * @param {number | null} shownItem
 * @returns {string}
 */
export function formatShown(shownBy, shownItem) {
  if (shownBy === null) {
    return text("play.shownNothing");
  }
  return text("play.shown", { item: shownItem, player: shownBy });
}
