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
export { validateFinalAnswerConfig } from "./isolated-config/isolated-config.js";

// Guessing response flow: make a guess, respond to it in turns and see what
// the client may know of the outcome.
export { GuessAction, Hidden, guessOutcomeSeenBy } from "./guess/guess.js";
export {
  InvalidResponse,
  ResponseType,
  acceptResponse,
  allowedResponses,
  matchingItems,
} from "./guessing-response/guessing-response.js";
export { startMainAction } from "./shared/action.js";
export {
  currentResponder,
  isGuessingResponseRoundOver,
  outcomeOfGuessingResponseRound,
  playGuessingResponseTurn,
  startGuessingResponseRound,
} from "./shared/turn-flow.js";
export {
  dealSets,
  randomOpponentResponse,
  validateSetSizes,
} from "./isolated-config/isolated-config.js";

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
  runGuessScale,
  runGuessingResponseScale,
  runScenario,
} from "./isolated-config/isolated-config.js";
