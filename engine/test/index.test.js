// The package entry is the engine's public API: what a client may use.
import assert from "node:assert/strict";
import { test } from "node:test";

import * as engine from "mystery-game-engine";

const publicApi = [
  "FinalAnswerAction",
  "FinalAnswerOutcome",
  "FinalAnswerCorrectness",
  "InvalidFinalAnswer",
  "evaluateFinalAnswer",
  "outcomeOfFinalAnswer",
  "GuessAction",
  "Hidden",
  "InvalidGuess",
  "guessOutcomeSeenBy",
  "InvalidResponse",
  "ResponseType",
  "acceptResponse",
  "allowedResponses",
  "matchingItems",
  "InvalidMainAction",
  "PlayerStatus",
  "currentPlayer",
  "isMatchOver",
  "matchSeenBy",
  "playFinalAnswerTurn",
  "playMainAction",
  "respondToGuess",
  "startMatch",
  "currentResponder",
  "isGuessingResponseRoundOver",
  "outcomeOfGuessingResponseRound",
  "playGuessingResponseTurn",
  "randomResponse",
  "startGuessingResponseRound",
  "startMainAction",
  "SubsetKind",
  "createSubset",
  "findSubset",
  "partitionItemSet",
  "isInvalid",
  "pickRandomItems",
  "buildGlobalItemSet",
  "distributeItems",
  "validateSetSizes",
  "ScenarioStatus",
  "Flow",
  "runFinalAnswerScale",
  "runGuessScale",
  "runGuessingResponseScale",
  "runScenario",
  "validateFinalAnswerConfig",
  "randomOpponentAction",
  "runMatchScale",
  "runMatchScenario",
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
