import assert from "node:assert/strict";
import { describe, test } from "node:test";

import { ANSWER_NAMES, clientAnswerFor } from "../../src/answers.js";

describe("clientAnswerFor", () => {
  const correctCollection = [4, 1, 7];

  test("correct returns the collection itself", () => {
    assert.deepEqual(clientAnswerFor("correct")(correctCollection), [4, 1, 7]);
  });

  test("wrong keeps the size and swaps one item for one not in it", () => {
    const answer = clientAnswerFor("wrong")(correctCollection);
    assert.deepEqual(answer, [2, 1, 7]);
  });

  test("short drops one item", () => {
    assert.deepEqual(clientAnswerFor("short")(correctCollection), [1, 7]);
  });

  test("empty returns no items", () => {
    assert.deepEqual(clientAnswerFor("empty")(correctCollection), []);
  });

  test("duplicate repeats the first item, even for a single item", () => {
    assert.deepEqual(
      clientAnswerFor("duplicate")(correctCollection),
      [4, 4, 7],
    );
    assert.deepEqual(clientAnswerFor("duplicate")([5]), [5, 5]);
  });

  test("an unknown name lists the known ones", () => {
    assert.throws(() => clientAnswerFor("lucky"), {
      message: `unknown answer "lucky": expected one of ${ANSWER_NAMES.join(", ")}`,
    });
  });
});
