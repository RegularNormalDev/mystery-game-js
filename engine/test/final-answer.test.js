// Cases T1-T12 and W1-W6: prototype/deliverable1/interaction5/final-answer
import assert from "node:assert/strict";
import { test } from "node:test";

import {
  AnswerOutcome,
  AnswerVerdict,
  InvalidFinalAnswer,
  evaluateFinalAnswer,
  resolveFinalAnswer,
  resolveLastRemaining,
} from "../src/final-answer.js";

const { Correct, Incorrect } = AnswerVerdict;

const verdictCases = [
  ["T1 the same items are correct", [1, 3, 9], [1, 3, 9], Correct],
  ["T2 order is ignored", [1, 3, 9], [9, 1, 3], Correct],
  ["T5 one missing item is incorrect", [1, 3, 9], [1, 3, 8], Incorrect],
  ["T9 a single item is correct", [1], [1], Correct],
  ["T10 a single wrong item is incorrect", [1], [2], Incorrect],
];

const wrongSize = "size differs from the correct collection";
const invalidCases = [
  ["T3 fewer items are invalid", [1, 3, 9], [1, 3], wrongSize],
  ["T4 more items are invalid", [1, 3, 9], [1, 3, 9, 5], wrongSize],
  ["T6 an empty answer is invalid", [1, 3, 9], [], "empty answer"],
  ["T7 a duplicate with the same size", [1, 3, 9], [1, 1, 3], "duplicate item"],
  ["T8 a duplicate with more items", [1, 3, 9], [1, 1, 3, 9], "duplicate item"],
  ["T11 an empty answer to one item", [1], [], "empty answer"],
];

function assertInvalidAnswer(judge, reason) {
  assert.throws(judge, (error) => {
    assert.ok(error instanceof InvalidFinalAnswer);
    assert.equal(error.reason, reason);
    assert.match(error.message, /expected .*, got \[/);
    return true;
  });
}

for (const [name, correctCollection, finalAnswer, verdict] of verdictCases) {
  test(name, () => {
    assert.equal(evaluateFinalAnswer(correctCollection, finalAnswer), verdict);
  });
}

for (const [name, correctCollection, finalAnswer, reason] of invalidCases) {
  test(name, () => {
    assertInvalidAnswer(
      () => evaluateFinalAnswer(correctCollection, finalAnswer),
      reason,
    );
  });
}

test("T12 an empty correct collection is an invalid setup", () => {
  assert.throws(() => evaluateFinalAnswer([], [1]), {
    message: /must not be empty.*got \[\]/,
  });
});

test("a correct collection with duplicates is an invalid setup", () => {
  assert.throws(() => evaluateFinalAnswer([1, 1], [1, 1]), {
    message: /must not contain duplicates.*got \[1,1\]/,
  });
});

const { Won, Lost, Undecided } = AnswerOutcome;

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

test("W5 an invalid answer has no outcome", () => {
  assertInvalidAnswer(() => resolveFinalAnswer([1, 3, 9], []), "empty answer");
});

test("W6 zero remaining players is an invalid setup", () => {
  assert.throws(() => resolveLastRemaining(0), {
    message: /at least 1.*got 0/,
  });
});
