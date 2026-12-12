// Cases T1-T12 and W1-W5: prototype/deliverable1/interaction3/final-answer
import assert from "node:assert/strict";
import { test } from "node:test";

import {
  AnswerOutcome,
  AnswerVerdict,
  evaluateFinalAnswer,
  resolveFinalAnswer,
  resolveLastRemaining,
} from "../src/final-answer.js";

const { Correct, Incorrect } = AnswerVerdict;

const verdictCases = [
  ["T1 the same items are correct", [1, 3, 9], [1, 3, 9], Correct],
  ["T2 order is ignored", [1, 3, 9], [9, 1, 3], Correct],
  ["T3 fewer items are incorrect", [1, 3, 9], [1, 3], Incorrect],
  ["T4 more items are incorrect", [1, 3, 9], [1, 3, 9, 5], Incorrect],
  ["T5 one missing item is incorrect", [1, 3, 9], [1, 3, 8], Incorrect],
  ["T6 an empty answer is incorrect", [1, 3, 9], [], Incorrect],
  ["T7 a duplicate with the same size", [1, 3, 9], [1, 1, 3], Incorrect],
  ["T8 a duplicate with more items", [1, 3, 9], [1, 1, 3, 9], Incorrect],
  ["T9 a single item is correct", [1], [1], Correct],
  ["T10 a single wrong item is incorrect", [1], [2], Incorrect],
  ["T11 an empty answer to one item", [1], [], Incorrect],
];

for (const [name, correctCollection, finalAnswer, verdict] of verdictCases) {
  test(name, () => {
    assert.equal(evaluateFinalAnswer(correctCollection, finalAnswer), verdict);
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
  assert.equal(resolveFinalAnswer([1, 3, 9], [1, 3]), Lost);
});

test("W3 the only player remaining wins", () => {
  assert.equal(resolveLastRemaining(1), Won);
});

test("W4 two players remaining are undecided", () => {
  assert.equal(resolveLastRemaining(2), Undecided);
});

test("W5 no player remaining is undecided", () => {
  assert.equal(resolveLastRemaining(0), Undecided);
});
