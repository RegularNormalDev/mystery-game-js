// Shared setup of the guessing tests: responses, and a partition of 1 to 8
// with the Final Answer Set 1 2 and one Player Set per list.
import {
  SubsetKind,
  partitionItemSet,
} from "../../src/shared/item-collection.js";

export const skip = { type: "Skip" };
export const show = (item) => ({ type: "Show", item });

/** @param {number[][]} playerItems The Player Sets, from position 1. */
export function withPlayerSets(...playerItems) {
  const finalAnswerSet = {
    kind: SubsetKind.FinalAnswerSet,
    items: [1, 2],
    ownerPosition: null,
  };
  const playerSets = playerItems.map((items, index) => ({
    kind: SubsetKind.PlayerSet,
    items,
    ownerPosition: index + 1,
  }));
  return partitionItemSet(
    [1, 2, 3, 4, 5, 6, 7, 8],
    [finalAnswerSet, ...playerSets],
  );
}
