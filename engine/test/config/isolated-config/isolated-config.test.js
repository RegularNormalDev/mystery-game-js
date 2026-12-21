// What the flows share, and the choice between them:
// prototype/deliverable3/interaction4/config/isolated-config
import assert from "node:assert/strict";
import { test } from "node:test";

import { runScenario } from "../../../src/config/isolated-config/isolated-config.js";
import { ScenarioStatus } from "../../../src/config/scenario-status.js";

test("I12 an unknown flow is invalid", () => {
  const result = runScenario({ flow: "Race" }, (low) => low);
  assert.equal(result.status, ScenarioStatus.Invalid);
  assert.equal(result.reason, "unknown flow");
  assert.equal(result.partition, null);
});
