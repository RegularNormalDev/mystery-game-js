import assert from "node:assert/strict";
import { describe, test } from "node:test";

import { formatItems } from "../../../src/shared/formatting.js";

describe("shared output", () => {
  test("formatItems joins items and names an empty list", () => {
    assert.equal(formatItems([3, 8, 9]), "3 8 9");
    assert.equal(formatItems([]), "(none)");
  });
});
