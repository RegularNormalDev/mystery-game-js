// The package entry is the engine's public API: what a client may use.
import assert from "node:assert/strict";
import { test } from "node:test";

import * as engine from "mystery-game-engine";

const publicApi = [
  // final answer flow
  "FinalAnswerOutcome",
  "FinalAnswerCorrectness",
  "InvalidFinalAnswer",
  "evaluateFinalAnswer",
  "outcomeOfFinalAnswer",
  "FinalAnswerPlayerStatus",
  "isFinalAnswerMatchOver",
  "playFinalAnswerTurn",
  "startFinalAnswerMatch",
  // guessing response flow
  "InvalidGuess",
  "InvalidResponse",
  "ResponseType",
  "acceptResponse",
  "allowedResponses",
  "matchingItems",
  "isGuessingResponseRoundOver",
  "playGuessingResponseTurn",
  "startGuessingResponseRound",
  "dealPlayerSets",
  "randomOpponentResponse",
  "validateGuessingResponseConfig",
  // shared
  "SubsetKind",
  "createSubset",
  "findSubset",
  "partitionItemSet",
  "pickRandomItems",
  "currentPlayer",
  "Flow",
  "ScenarioStatus",
  "buildGlobalItemSet",
  "runFinalAnswerScale",
  "runGuessingResponseScale",
  "runScenario",
  "validateFinalAnswerConfig",
];

test("the package entry exports exactly the public API", () => {
  assert.deepEqual(Object.keys(engine).sort(), [...publicApi].sort());
});

test("engine internals are not reachable through the package", async () => {
  await assert.rejects(
    import("mystery-game-engine/src/shared/item-collection.js"),
    {
      code: "ERR_PACKAGE_PATH_NOT_EXPORTED",
    },
  );
});
