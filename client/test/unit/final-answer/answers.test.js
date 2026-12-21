import assert from "node:assert/strict";
import { describe, test } from "node:test";

import {
  ANSWER_NAMES,
  clientAnswerFor,
} from "../../../src/final-answer/answers.js";

describe("clientAnswerFor", () => {
  const finalAnswerSet = [4, 1, 7];

  test("correct returns the collection itself", () => {
    assert.deepEqual(clientAnswerFor("correct")(finalAnswerSet), [4, 1, 7]);
  });

  test("incorrect keeps the size and swaps one item for one not in it", () => {
    const answer = clientAnswerFor("incorrect")(finalAnswerSet);
    assert.deepEqual(answer, [2, 1, 7]);
  });

  test("short drops one item", () => {
    assert.deepEqual(clientAnswerFor("short")(finalAnswerSet), [1, 7]);
  });

  test("empty returns no items", () => {
    assert.deepEqual(clientAnswerFor("empty")(finalAnswerSet), []);
  });

  test("duplicate repeats the first item, even for a single item", () => {
    assert.deepEqual(clientAnswerFor("duplicate")(finalAnswerSet), [4, 4, 7]);
    assert.deepEqual(clientAnswerFor("duplicate")([5]), [5, 5]);
  });

  test("an unknown name lists the known ones", () => {
    assert.throws(() => clientAnswerFor("lucky"), {
      message: `unknown answer "lucky": expected one of ${ANSWER_NAMES.join(", ")}`,
    });
  });
});
