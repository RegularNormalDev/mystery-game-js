// What the flows share, and the choice between them:
// prototype/deliverable3/interaction3/isolated-config
import assert from "node:assert/strict";
import { test } from "node:test";

import {
  ScenarioStatus,
  buildGlobalItemSet,
  runScenario,
} from "../../src/isolated-config/isolated-config.js";

test("I12 an unknown flow is invalid", () => {
  const result = runScenario({ flow: "Race" }, (low) => low);
  assert.equal(result.status, ScenarioStatus.Invalid);
  assert.equal(result.reason, "unknown flow");
  assert.equal(result.partition, null);
});

test("the global set is numbered from 1", () => {
  assert.deepEqual(buildGlobalItemSet(3), [1, 2, 3]);
});

test("a global set cannot be built with fewer than 2 items", () => {
  assert.throws(() => buildGlobalItemSet(2), { message: /at least 3.*got 2/ });
});
