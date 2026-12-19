// Hand-built partitions for the guess tests.
import {
  SubsetKind,
  partitionItemSet,
} from "../../src/shared/item-collection.js";

export const tenItems = [1, 2, 3, 4, 5, 6, 7, 8, 9, 10];

/** A partition with a Final Answer Set and one Player Set per list. */
export function partitionOf(globalItemSet, finalAnswer, ...playerItems) {
  const finalAnswerSet = {
    kind: SubsetKind.FinalAnswerSet,
    items: finalAnswer,
    ownerPosition: null,
  };
  const playerSets = playerItems.map((items, index) => ({
    kind: SubsetKind.PlayerSet,
    items,
    ownerPosition: index + 1,
  }));
  return partitionItemSet(globalItemSet, [finalAnswerSet, ...playerSets]);
}
