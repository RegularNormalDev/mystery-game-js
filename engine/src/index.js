// The engine's public API. Clients import "mystery-game-engine" and reach the
// engine only through these names; everything else is internal.
// Final answer flow: judge one answer, then play it in turns.
export {
  FinalAnswerOutcome,
  FinalAnswerVerdict,
  InvalidFinalAnswer,
  evaluateFinalAnswer,
  outcomeOfFinalAnswer,
} from "./final-answer.js";
export {
  FinalAnswerPlayerStatus,
  isFinalAnswerMatchOver,
  playFinalAnswerTurn,
  startFinalAnswerMatch,
} from "./turn-flow.js";

// Guessing response flow: decide one response, then play it in turns.
export {
  InvalidGuess,
  InvalidResponse,
  ResponseType,
  acceptResponse,
  allowedResponses,
  matchingItems,
} from "./guessing-response.js";
export {
  isGuessingResponseRoundOver,
  playGuessingResponseTurn,
  startGuessingResponseRound,
} from "./turn-flow.js";

// Shared by both flows: sets of items, random picks, turns and scenarios.
export {
  SubsetKind,
  createSubset,
  findSubset,
  partitionItemSet,
} from "./item-collection.js";
export { pickRandomItems } from "./randomness.js";
export { currentPlayer } from "./turn-flow.js";
export {
  Flow,
  ScenarioStatus,
  buildGlobalItemSet,
  runFinalAnswerScale,
  runGuessingResponseScale,
  runScenario,
  validateFinalAnswerConfig,
} from "./config.js";
