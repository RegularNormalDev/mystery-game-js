import assert from "node:assert/strict";
import { test } from "node:test";

import { VALID, invalid, isInvalid } from "../../src/shared/verdict.js";

test("isInvalid is true for an Invalid value and false for a valid one", () => {
  assert.equal(isInvalid(invalid("duplicate item")), true);
  assert.equal(isInvalid(VALID), false);
  assert.equal(isInvalid({ items: [1, 2] }), false);
});
