import assert from "node:assert/strict";
import { describe, test } from "node:test";

import { createRandomSource } from "../../../src/shared/random-source.js";

describe("createRandomSource", () => {
  test("the same seed gives the same sequence", () => {
    const first = createRandomSource(42);
    const second = createRandomSource(42);
    const draws = (source) => [1, 2, 3, 4].map(() => source(1, 100));
    assert.deepEqual(draws(first), draws(second));
  });

  test("every value is inside the inclusive range", () => {
    const randomInteger = createRandomSource(7);
    for (let draw = 0; draw < 500; draw += 1) {
      const value = randomInteger(3, 5);
      assert.ok(value >= 3 && value <= 5, `got ${value}`);
    }
  });

  test("a negative seed stays inside the range and repeats", () => {
    const draws = (source) => [1, 2, 3, 4].map(() => source(1, 10));
    const values = draws(createRandomSource(-5));
    assert.ok(
      values.every((value) => value >= 1 && value <= 10),
      `got ${values}`,
    );
    assert.deepEqual(draws(createRandomSource(-5)), values);
  });

  test("without a seed it still stays inside the range", () => {
    const randomInteger = createRandomSource(undefined);
    assert.equal(randomInteger(4, 4), 4);
  });
});
