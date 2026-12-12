// Cases T, W, I and P: prototype/deliverable1/interaction5/final-answer
import assert from "node:assert/strict";
import { describe, test } from "node:test";

import {
  AnswerOutcome,
  AnswerVerdict,
  InvalidFinalAnswer,
  evaluateFinalAnswer,
  resolveFinalAnswer,
  resolveLastRemaining,
} from "../src/final-answer.js";

const { Correct, Incorrect } = AnswerVerdict;
const { Won, Lost, Undecided } = AnswerOutcome;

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
  const verdictCases = [
    ["T1 the same items are correct", [1, 3, 9], [1, 3, 9], Correct],
    ["T2 order is ignored", [1, 3, 9], [9, 1, 3], Correct],
    ["T3 one missing item is incorrect", [1, 3, 9], [1, 3, 8], Incorrect],
    ["T4 a single item is correct", [1], [1], Correct],
    ["T5 a single wrong item is incorrect", [1], [2], Incorrect],
  ];

  for (const [name, correctCollection, finalAnswer, verdict] of verdictCases) {
    test(name, () => {
      assert.equal(
        evaluateFinalAnswer(correctCollection, finalAnswer),
        verdict,
      );
    });
  }

  test("W1 a correct answer wins", () => {
    assert.equal(resolveFinalAnswer([1, 3, 9], [1, 3, 9]), Won);
  });

  test("W2 an incorrect answer loses", () => {
    assert.equal(resolveFinalAnswer([1, 3, 9], [1, 3, 8]), Lost);
  });

  test("W3 the only player remaining wins", () => {
    assert.equal(resolveLastRemaining(1), Won);
  });

  test("W4 two players remaining are undecided", () => {
    assert.equal(resolveLastRemaining(2), Undecided);
  });
});

describe("invalid input", () => {
  const wrongSize = "size differs from the correct collection";
  const invalidCases = [
    ["I1 fewer items", [1, 3, 9], [1, 3], wrongSize],
    ["I2 more items", [1, 3, 9], [1, 3, 9, 5], wrongSize],
    ["I3 an empty answer", [1, 3, 9], [], "empty answer"],
    ["I4 a duplicate, same size", [1, 3, 9], [1, 1, 3], "duplicate item"],
    ["I5 a duplicate, more items", [1, 3, 9], [1, 1, 3, 9], "duplicate item"],
    ["I6 an empty answer to one item", [1], [], "empty answer"],
  ];

  for (const [name, correctCollection, finalAnswer, reason] of invalidCases) {
    test(name, () => {
      assertInvalidAnswer(
        () => evaluateFinalAnswer(correctCollection, finalAnswer),
        reason,
      );
    });
  }

  test("I7 an invalid answer has no outcome", () => {
    assertInvalidAnswer(
      () => resolveFinalAnswer([1, 3, 9], []),
      "empty answer",
    );
  });
});

describe("precondition failures", () => {
  test("P1 the correct collection is empty", () => {
    assertPreconditionFails(
      () => evaluateFinalAnswer([], [1]),
      /must not be empty.*got \[\]/,
    );
  });

  test("P2 the correct collection has a duplicate", () => {
    assertPreconditionFails(
      () => evaluateFinalAnswer([1, 1, 3], [1, 3, 9]),
      /must not contain duplicates.*got \[1,1,3\]/,
    );
  });

  test("P3 zero players remain", () => {
    assertPreconditionFails(() => resolveLastRemaining(0), /at least 1.*got 0/);
  });
});
