// The engine's public API. Clients import "mystery-game-engine" and reach the
// engine only through these names; everything else is internal.
export {
  AnswerOutcome,
  AnswerVerdict,
  InvalidFinalAnswer,
  evaluateFinalAnswer,
  resolveFinalAnswer,
} from "./final-answer.js";
export {
  SubsetKind,
  createSubset,
  findSubset,
  partitionItemSet,
} from "./item-collection.js";
export {
  InvalidGuess,
  InvalidResponse,
  ResponseType,
  allowedResponses,
  matchingItems,
  respondToGuess,
} from "./guessing-response.js";
export { INVALID_SELECTION, pickRandomItems } from "./randomness.js";
export {
  PlayerStatus,
  currentPlayer,
  isGuessingRoundOver,
  isOver,
  playGuessTurn,
  playTurn,
  startGuessingRound,
  startMatch,
} from "./turn-flow.js";
export {
  ScenarioStatus,
  buildGlobalItemSet,
  runScale,
  runScenario,
  validateConfig,
} from "./config.js";
