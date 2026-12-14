// The package entry is the engine's public API: what a client may use.
import assert from "node:assert/strict";
import { test } from "node:test";

import * as engine from "mystery-game-engine";

const publicApi = [
  // final-answer
  "AnswerOutcome",
  "AnswerVerdict",
  "InvalidFinalAnswer",
  "evaluateFinalAnswer",
  "resolveFinalAnswer",
  // item-collection
  "SubsetKind",
  "createSubset",
  "findSubset",
  "partitionItemSet",
  // guessing-response
  "InvalidGuess",
  "InvalidResponse",
  "ResponseType",
  "allowedResponses",
  "matchingItems",
  "respondToGuess",
  // randomness
  "pickRandomItems",
  // turn-flow
  "PlayerStatus",
  "currentPlayer",
  "isOver",
  "playTurn",
  "startMatch",
  "isGuessingRoundOver",
  "playGuessTurn",
  "startGuessingRound",
  // config
  "Flow",
  "ScenarioStatus",
  "buildGlobalItemSet",
  "runFinalAnswerScale",
  "runGuessingScale",
  "runScenario",
  "validateFinalAnswerConfig",
];

test("the package entry exports exactly the public API", () => {
  assert.deepEqual(Object.keys(engine).sort(), [...publicApi].sort());
});

test("engine internals are not reachable through the package", async () => {
  await assert.rejects(import("mystery-game-engine/src/item-collection.js"), {
    code: "ERR_PACKAGE_PATH_NOT_EXPORTED",
  });
});
