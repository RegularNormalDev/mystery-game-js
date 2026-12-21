// The engine's public API. Clients import "mystery-game-engine" and reach the
// engine only through these names; everything else is internal.
// Final answer: judge one answer.
export {
  FinalAnswerAction,
  FinalAnswerOutcome,
  FinalAnswerCorrectness,
  InvalidFinalAnswer,
  evaluateFinalAnswer,
  outcomeOfFinalAnswer,
} from "./action/final-answer/final-answer.js";

// Guess and guessing response: what may be asked, responded to and known.
export {
  GuessAction,
  Hidden,
  InvalidGuess,
  guessOutcomeSeenBy,
} from "./action/guess/guess.js";
export {
  InvalidResponse,
  ResponseType,
  acceptResponse,
  allowedResponses,
  matchingItems,
} from "./action/guessing-response/guessing-response.js";

// Turns: a whole match, and the sub turn of one guess.
export {
  InvalidMainAction,
  PlayerStatus,
  currentPlayer,
  isMatchOver,
  matchSeenBy,
  playFinalAnswerTurn,
  playMainAction,
  respondToGuess,
  startMatch,
} from "./turn/turn-flow.js";
export {
  currentResponder,
  isGuessingResponseRoundOver,
  outcomeOfGuessingResponseRound,
  playGuessingResponseTurn,
  randomResponse,
  startGuessingResponseRound,
} from "./turn/sub-turn.js";

// Sets of items and random picks.
export { startMainAction } from "./action/action.js";
export {
  SubsetKind,
  createSubset,
  findSubset,
  partitionItemSet,
} from "./shared/item-collection.js";
export { isInvalid } from "./shared/verdict.js";
export { pickRandomItems } from "./shared/randomness.js";
export {
  buildGlobalItemSet,
  distributeItems,
  validateSetSizes,
} from "./config/item-distribution.js";

// Scenarios, for testing: one flow on its own, or whole matches.
export { ScenarioStatus } from "./config/scenario-status.js";
export {
  Flow,
  runFinalAnswerScale,
  runGuessScale,
  runGuessingResponseScale,
  runScenario,
  validateFinalAnswerConfig,
} from "./config/isolated-config/isolated-config.js";
export {
  randomOpponentAction,
  runMatchScale,
  runMatchScenario,
} from "./config/connected-config.js";
