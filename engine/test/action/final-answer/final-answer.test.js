// Cases T, W, I and P: prototype/deliverable3/interaction4/final-answer
import assert from "node:assert/strict";
import { describe, test } from "node:test";

import {
  FinalAnswerOutcome,
  FinalAnswerCorrectness,
  InvalidFinalAnswer,
  evaluateFinalAnswer,
  outcomeOfFinalAnswer,
  outcomeForRemainingPlayers,
  FinalAnswerAction,
} from "../../../src/action/final-answer/final-answer.js";
import {
  SubsetKind,
  partitionItemSet,
} from "../../../src/shared/item-collection.js";
import {
  ActionChoice,
  activeOrPassive,
  requiredActions,
  startMainAction,
} from "../../../src/action/action.js";

const { Correct, Incorrect } = FinalAnswerCorrectness;
const { Won, Lost, Undecided } = FinalAnswerOutcome;

const globalItemSet = [1, 2, 3, 4, 5, 6, 7, 8, 9];

/** A partition whose Final Answer Set holds these items. */
function withFinalAnswerSet(items) {
  const kind = SubsetKind.FinalAnswerSet;
  return partitionItemSet(globalItemSet, [
    { kind, items, ownerPosition: null },
  ]);
}

const P = withFinalAnswerSet([1, 3, 9]);

function assertInvalidAnswer(judge, reason) {
  assert.throws(judge, (error) => {
    assert.ok(error instanceof InvalidFinalAnswer);
    assert.equal(error.reason, reason);
    assert.match(error.message, /expected .*, got \[/);
    return true;
  });
}

// A broken contract must not look like a player's invalid answer.
function assertPreconditionFails(call, message) {
  assert.throws(call, (error) => {
    assert.ok(!(error instanceof InvalidFinalAnswer));
    assert.match(error.message, message);
    return true;
  });
}

describe("game results", () => {
  const correctnessCases = [
    ["T1 the same items are correct", [1, 3, 9], [1, 3, 9], Correct],
    ["T2 order is ignored", [1, 3, 9], [9, 1, 3], Correct],
    ["T3 one missing item is incorrect", [1, 3, 9], [1, 3, 8], Incorrect],
    ["T4 a single item is correct", [1], [1], Correct],
    ["T5 a single incorrect item is incorrect", [1], [2], Incorrect],
  ];

  for (const [name, items, finalAnswer, correctness] of correctnessCases) {
    test(name, () => {
      const partition = withFinalAnswerSet(items);
      assert.equal(evaluateFinalAnswer(partition, finalAnswer), correctness);
    });
  }

  test("W1 a correct answer wins", () => {
    assert.equal(outcomeOfFinalAnswer(P, [1, 3, 9]), Won);
  });

  test("W2 an incorrect answer loses", () => {
    assert.equal(outcomeOfFinalAnswer(P, [1, 3, 8]), Lost);
  });

  test("W3 the only player remaining wins", () => {
    assert.equal(outcomeForRemainingPlayers(1), Won);
  });

  test("W4 two players remaining are undecided", () => {
    assert.equal(outcomeForRemainingPlayers(2), Undecided);
  });
});

describe("invalid input", () => {
  const sizeDiffers = "size differs from the Final Answer Set";
  const unknownItem = "item is not in the global item set";
  const invalidCases = [
    ["I1 fewer items", [1, 3, 9], [1, 3], sizeDiffers],
    ["I2 more items", [1, 3, 9], [1, 3, 9, 5], sizeDiffers],
    ["I3 an empty answer", [1, 3, 9], [], "empty answer"],
    ["I4 a duplicate, same size", [1, 3, 9], [1, 1, 3], "duplicate item"],
    ["I5 a duplicate, more items", [1, 3, 9], [1, 1, 3, 9], "duplicate item"],
    ["I6 an empty answer to one item", [1], [], "empty answer"],
    ["I8 an unknown item", [1, 3, 9], [1, 3, 99], unknownItem],
    ["I9 unknown is checked before size", [1, 3, 9], [99], unknownItem],
  ];

  for (const [name, items, finalAnswer, reason] of invalidCases) {
    test(name, () => {
      const partition = withFinalAnswerSet(items);
      assertInvalidAnswer(
        () => evaluateFinalAnswer(partition, finalAnswer),
        reason,
      );
    });
  }

  test("I7 an invalid answer has no outcome", () => {
    assertInvalidAnswer(() => outcomeOfFinalAnswer(P, []), "empty answer");
  });
});

describe("precondition failures", () => {
  test("P1 the partition has no Final Answer Set", () => {
    const kind = SubsetKind.PlayerSet;
    const partition = partitionItemSet(globalItemSet, [
      { kind, items: [1], ownerPosition: 1 },
    ]);
    assertPreconditionFails(
      () => evaluateFinalAnswer(partition, [1]),
      /no Final Answer Set/,
    );
  });

  test("P3 zero players remain", () => {
    assertPreconditionFails(
      () => outcomeForRemainingPlayers(0),
      /at least 1.*got 0/,
    );
  });
});

describe("as an action", () => {
  const action = () => startMainAction(FinalAnswerAction, 1, false);
  const smallest = partitionItemSet(
    [1, 2, 3],
    [{ kind: SubsetKind.FinalAnswerSet, items: [1], ownerPosition: null }],
  );

  test("A1 a player still in the match starts a Final Answer", () => {
    assert.deepEqual(action(), { kind: FinalAnswerAction, actorPosition: 1 });
  });

  test("A2 a Final Answer requires nothing next", () => {
    assert.deepEqual(requiredActions(action(), [1, 2, 3]), []);
  });

  test("A3 in the smallest game every move is allowed", () => {
    assert.equal(evaluateFinalAnswer(smallest, [1]), Correct);
    assert.equal(evaluateFinalAnswer(smallest, [2]), Incorrect);
    assert.equal(evaluateFinalAnswer(smallest, [3]), Incorrect);
  });

  test("A4 a Final Answer is active even in the smallest game", () => {
    assert.equal(activeOrPassive([[1], [2], [3]]), ActionChoice.Active);
  });

  test("P4 an eliminated player gives no Final Answer", () => {
    assert.throws(
      () => startMainAction(FinalAnswerAction, 1, true),
      /eliminated/,
    );
  });
});
