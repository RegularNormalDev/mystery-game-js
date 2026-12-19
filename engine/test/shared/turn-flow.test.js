// The turn order both flows share: prototype/deliverable3/interaction2/turn-flow
import assert from "node:assert/strict";
import { test } from "node:test";

import { startTurnOrder } from "../../src/shared/turn-flow.js";

test("a turn order starts at position 1 with every player active", () => {
  assert.deepEqual(startTurnOrder(2), {
    players: [
      { position: 1, status: "Active" },
      { position: 2, status: "Active" },
    ],
    currentPosition: 1,
  });
});

test("a turn order needs at least 2 players", () => {
  assert.throws(() => startTurnOrder(1), { message: /at least 2 players/ });
});
