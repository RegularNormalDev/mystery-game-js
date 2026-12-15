import assert from "node:assert/strict";
import { describe, test } from "node:test";

import {
  formatItems,
  formatScaleReport,
  formatScenarioResult,
} from "../../src/output.js";

const completed = {
  status: "Completed",
  reason: null,
  clientStatus: "Winner",
  winnerPosition: 1,
};
const invalid = {
  status: "Invalid",
  reason: "at least 2 players are needed",
  clientStatus: null,
  winnerPosition: null,
};

describe("output", () => {
  test("formatItems joins items and names an empty list", () => {
    assert.equal(formatItems([3, 8, 9]), "3 8 9");
    assert.equal(formatItems([]), "(none)");
  });

  test("a completed scenario shows the client and the winner", () => {
    assert.deepEqual(formatScenarioResult(completed), [
      "Status: Completed",
      "Client (player 1): Winner",
      "Winner: player 1",
    ]);
  });

  test("an invalid scenario shows its reason", () => {
    assert.deepEqual(formatScenarioResult(invalid), [
      "Status: Invalid",
      "Reason: at least 2 players are needed",
    ]);
  });

  test("a scale report keeps invalid rows with their reason", () => {
    const sizes = [
      { globalSize: 5, finalAnswerSetSize: 2, playerCount: 2 },
      { globalSize: 5, finalAnswerSetSize: 2, playerCount: 1 },
    ];
    const lines = formatScaleReport(sizes, [completed, invalid]);
    assert.equal(lines.length, 3);
    assert.match(lines[0], /^global\s+final answer set\s+players\s+status/);
    assert.match(lines[1], /^5\s+2\s+2\s+Completed\s+Winner\s+1$/);
    assert.match(lines[2], /Invalid\s+-\s+-\s+at least 2 players are needed$/);
  });
});
