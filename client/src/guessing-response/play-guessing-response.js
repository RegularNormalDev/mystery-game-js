// An interactive guessing response round: player 1 guesses at random and the
// client is player 2, asked first. The engine sets the round up, judges every
// response and says what the client may see.
import {
  GuessAction,
  Hidden,
  InvalidResponse,
  ResponseType,
  currentResponder,
  distributeItems,
  guessOutcomeSeenBy,
  isGuessingResponseRoundOver,
  outcomeOfGuessingResponseRound,
  pickRandomItems,
  playGuessingResponseTurn,
  randomResponse,
  startGuessingResponseRound,
  startMainAction,
} from "mystery-game-engine";

import { formatItems } from "../shared/formatting.js";
import { readResponse } from "../shared/round/read-items.js";
import {
  announceOwnSet,
  formatSets,
  formatShown,
  readRoundSizes,
} from "../shared/round/guess-round.js";
import { text } from "../shared/texts.js";

/** @typedef {import("../commands.js").CommandContext} CommandContext */
/** @typedef {import("../commands.js").Terminal} Terminal */
/** @typedef {import("../shared/command-line/arguments.js").CommandOptions} CommandOptions */
/** @typedef {{ type: string, item?: number }} Response */

const GUESSER_POSITION = 1;
const CLIENT_POSITION = 2;
/**
 * @typedef {object} PlayState
 * @property {ReturnType<typeof distributeItems>} partition
 * @property {ReturnType<typeof startGuessingResponseRound>} round
 */

/**
 * @example
 * await playGuessingResponse({ global: 10, players: 4, "final-answer-set": 3,
 *   "player-set": 1 }, context);
 *
 * @param {CommandOptions} options
 * @param {CommandContext} context
 * @returns {Promise<void>}
 */
export async function playGuessingResponse(options, context) {
  const sizes = readRoundSizes(options, context.terminal);
  if (sizes === null) {
    return;
  }
  const state = drawRound(sizes, context);
  const finished = await playResponseTurns(state, context);
  if (!finished) {
    context.terminal.print(text("guessingResponse.noResponse"));
    return;
  }
  reportEnd(state, context);
}

/**
 * Distributes the items and then draws the guess, in the order a scenario does, so a
 * seed gives the same round in both.
 *
 * @param {import("../shared/round/guess-round.js").RoundSizes} sizes Valid ones.
 * @param {CommandContext} context
 * @returns {PlayState}
 */
function drawRound(sizes, { terminal, randomInteger, debugLog }) {
  const partition = distributeItems(sizes, randomInteger);
  const guess = pickRandomItems(
    partition.globalItemSet,
    sizes.finalAnswerSetSize,
    randomInteger,
  );
  const { subsets, remainingItemSet } = partition;
  debugLog("play.start", { sizes, guess, subsets, remainingItemSet });
  announceRound(partition, guess, terminal);
  const guessAction = startMainAction(GuessAction, GUESSER_POSITION, false);
  const round = startGuessingResponseRound(
    partition,
    guessAction,
    guess,
    sizes.playerCount,
  );
  return { partition, round };
}

/**
 * The client sees its own set and the guess.
 *
 * @param {PlayState["partition"]} partition
 * @param {number[]} guess
 * @param {Terminal} terminal
 */
function announceRound(partition, guess, terminal) {
  const key = "guessingResponse.youArePlayer";
  announceOwnSet(partition, CLIENT_POSITION, key, terminal);
  terminal.print(text("result.guess", { items: formatItems(guess) }));
}

/**
 * @param {PlayState} state
 * @param {CommandContext} context
 * @returns {Promise<boolean>} False when input ended.
 */
async function playResponseTurns(state, { terminal, randomInteger }) {
  const { partition, round } = state;
  while (!isGuessingResponseRoundOver(round)) {
    const position = currentResponder(round);
    if (position !== CLIENT_POSITION) {
      const response = randomResponse(round, partition, randomInteger);
      playAndReport(state, position, response, terminal);
    } else if (!(await playClientResponseTurn(state, terminal))) {
      return false;
    }
  }
  return true;
}

/**
 * Asks until the engine accepts a response, or input ends. A refused response
 * changes nothing in the engine, so asking again is safe.
 *
 * @param {PlayState} state
 * @param {Terminal} terminal
 * @returns {Promise<boolean>} False when input ended.
 */
async function playClientResponseTurn(state, terminal) {
  for (;;) {
    const line = await terminal.ask(text("guessingResponse.prompt"));
    if (line === null) {
      return false;
    }
    const response = readResponse(line);
    if (response === null) {
      terminal.print(text("guessingResponse.notAnItem"));
      continue;
    }
    if (tryResponse(state, response, terminal)) {
      return true;
    }
  }
}

/**
 * @param {PlayState} state
 * @param {Response} response The client's.
 * @param {Terminal} terminal
 * @returns {boolean} False when the engine refused the response.
 */
function tryResponse(state, response, terminal) {
  try {
    playAndReport(state, CLIENT_POSITION, response, terminal);
  } catch (error) {
    if (!(error instanceof InvalidResponse)) {
      throw error;
    }
    terminal.print(text("guessingResponse.invalid", { reason: error.reason }));
    return false;
  }
  return true;
}

/**
 * @param {PlayState} state
 * @param {number} position
 * @param {Response} response
 * @param {Terminal} terminal
 */
function playAndReport({ partition, round }, position, response, terminal) {
  playGuessingResponseTurn(round, partition, response);
  terminal.print(
    text(responseKey(round, response), { position, item: response.item }),
  );
}

/**
 * A shown item ends the round, so the engine can say what the client may know
 * of it: the item itself, or Hidden.
 *
 * @param {PlayState["round"]} round
 * @param {Response} response
 * @returns {string} The key of the sentence that reports the response.
 */
function responseKey(round, { type }) {
  if (type !== ResponseType.Show) {
    return "play.playerSkips";
  }
  const outcome = outcomeOfGuessingResponseRound(round);
  const { shownItem } = guessOutcomeSeenBy(outcome, CLIENT_POSITION);
  return shownItem === Hidden
    ? "guessingResponse.playerShowsHidden"
    : "play.playerShows";
}

/**
 * The other players' sets stay hidden until here. The shown item stays hidden
 * unless the client may know it.
 *
 * @param {PlayState} state
 * @param {CommandContext} context
 */
function reportEnd({ partition, round }, { terminal, debugLog }) {
  const outcome = outcomeOfGuessingResponseRound(round);
  const { shownBy, shownItem } = guessOutcomeSeenBy(outcome, CLIENT_POSITION);
  terminal.print(formatSets(partition).join("\n"));
  terminal.print(
    shownItem === Hidden
      ? text("guessingResponse.shownHidden", { player: shownBy })
      : formatShown(shownBy, shownItem),
  );
  debugLog("play.end", { shownBy, shownItem });
}
