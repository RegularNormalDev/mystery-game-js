// Settings and random sources of the guess flow tests. With the lowest values
// the items are distributed in order: 1 2, then 3 4, 5 6 and 7 8; 9 and 10 remain.
import { ScriptedRandomSource } from "./random-sources.js";

export const sizes = {
  globalSize: 10,
  finalAnswerSetSize: 2,
  playerCount: 3,
  playerSetSize: 2,
};

export const smallest = {
  globalSize: 3,
  finalAnswerSetSize: 1,
  playerCount: 2,
  playerSetSize: 1,
};

/** Distributes in order, then makes the automatic guess of `sizes` hit `guess`. */
export const aimedAt = (guess) =>
  new ScriptedRandomSource([
    ...Array(8).fill("low"),
    ...guess.map((item) => item - 1),
  ]);

/** The same for the smallest game, which has one item to guess. */
export const aimedAtSmallest = (item) =>
  new ScriptedRandomSource(["low", "low", item - 1]);

export const itemsOf = (partition) =>
  partition.subsets.map((subset) => subset.items);

export const invalidSizes = [
  [
    "two items",
    { globalSize: 2 },
    "global item set must have at least 3 items",
  ],
  ["one player", { playerCount: 1 }, "at least 2 players are needed"],
  ["empty sets", { playerSetSize: 0 }, "player set must not be empty"],
  [
    "too many items to distribute",
    { globalSize: 7 },
    "not enough items for every set",
  ],
  [
    "an empty final answer set",
    { finalAnswerSetSize: 0 },
    "final answer set must not be empty",
  ],
];

/**
 * Plays the smallest game once for each guess, 1 to 3.
 *
 * @param {(item: number) => { skippedBy: number[], shownBy: number | null, shownItem: number | null }} outcomeOf
 * @returns {object[]} Who skipped and who showed what, for each guess.
 */
export const smallestGameOutcomes = (outcomeOf) =>
  [1, 2, 3].map((item) => {
    const { skippedBy, shownBy, shownItem } = outcomeOf(item);
    return { skippedBy, shownBy, shownItem };
  });

/** G8 and C5: position 2, the only one asked, skips, skips and shows 3. */
export const smallestGameExpected = [
  { skippedBy: [2], shownBy: null, shownItem: null },
  { skippedBy: [2], shownBy: null, shownItem: null },
  { skippedBy: [], shownBy: 2, shownItem: 3 },
];
