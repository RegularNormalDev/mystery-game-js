// The engine's public API. Clients import "mystery-game-engine" and reach the
// engine only through these names; everything else is internal.
// Final answer flow: judge one answer, then play it in turns.
export {
  FinalAnswerOutcome,
  FinalAnswerCorrectness,
  InvalidFinalAnswer,
  evaluateFinalAnswer,
  outcomeOfFinalAnswer,
} from "./final-answer/final-answer.js";
export {
  FinalAnswerPlayerStatus,
  isFinalAnswerMatchOver,
  playFinalAnswerTurn,
  startFinalAnswerMatch,
} from "./shared/turn-flow.js";
export { validateFinalAnswerConfig } from "./config/config.js";

// Guessing response flow: decide one response, then play it in turns.
export {
  InvalidGuess,
  InvalidResponse,
  ResponseType,
  acceptResponse,
  allowedResponses,
  matchingItems,
} from "./guessing-response/guessing-response.js";
export {
  isGuessingResponseRoundOver,
  playGuessingResponseTurn,
  startGuessingResponseRound,
} from "./shared/turn-flow.js";
export {
  dealPlayerSets,
  randomOpponentResponse,
  validateGuessingResponseConfig,
} from "./config/config.js";

// Shared by both flows: sets of items, random picks, turns and scenarios.
export {
  SubsetKind,
  createSubset,
  findSubset,
  partitionItemSet,
} from "./shared/item-collection.js";
export { pickRandomItems } from "./shared/randomness.js";
export { currentPlayer } from "./shared/turn-flow.js";
export {
  Flow,
  ScenarioStatus,
  buildGlobalItemSet,
  runFinalAnswerScale,
  runGuessingResponseScale,
  runScenario,
} from "./config/config.js";
