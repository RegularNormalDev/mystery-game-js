// What both flows of config share, and the choice between them:
// prototype/deliverable2/interaction5/config
import assert from "node:assert/strict";
import { test } from "node:test";

import {
  ScenarioStatus,
  buildGlobalItemSet,
  runScenario,
} from "../../src/config/config.js";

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
  assert.throws(() => buildGlobalItemSet(1), { message: /at least 2.*got 1/ });
});
