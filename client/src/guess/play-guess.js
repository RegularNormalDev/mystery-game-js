// An interactive guess: the client is player 1 and guesses, and the opponents
// respond at random. The engine checks the guess, judges every response and
// says what the client may see.
import {
  GuessAction,
  InvalidGuess,
  ResponseType,
  currentResponder,
  distributeItems,
  guessOutcomeSeenBy,
  isGuessingResponseRoundOver,
  outcomeOfGuessingResponseRound,
  playGuessingResponseTurn,
  randomResponse,
  startGuessingResponseRound,
  startMainAction,
} from "mystery-game-engine";

import {
  announceOwnSet,
  formatSets,
  formatShown,
  readRoundSizes,
} from "../shared/round/guess-round.js";
import { readItems } from "../shared/round/read-items.js";
import { text } from "../shared/texts.js";

/** @typedef {import("../commands.js").CommandContext} CommandContext */
/** @typedef {import("../commands.js").Terminal} Terminal */
/** @typedef {import("../shared/command-line/arguments.js").CommandOptions} CommandOptions */
/** @typedef {ReturnType<typeof distributeItems>} Partition */
/** @typedef {ReturnType<typeof startGuessingResponseRound>} Round */

const CLIENT_POSITION = 1;

/**
 * @example
 * await playGuess({ global: 10, players: 4, "final-answer-set": 3,
 *   "player-set": 1 }, context);
 *
 * @param {CommandOptions} options
 * @param {CommandContext} context
 * @returns {Promise<void>}
 */
export async function playGuess(options, context) {
  const { terminal, randomInteger, debugLog } = context;
  const sizes = readRoundSizes(options, terminal);
  if (sizes === null) {
    return;
  }
  const partition = distributeItems(sizes, randomInteger);
  const { subsets, remainingItemSet } = partition;
  debugLog("play.start", { sizes, subsets, remainingItemSet });
  announceOwnSet(partition, CLIENT_POSITION, "guess.youArePlayer", terminal);
  const round = await askForGuess(partition, sizes.playerCount, terminal);
  if (round === null) {
    terminal.print(text("guess.noGuess"));
    return;
  }
  playOpponentResponses(round, partition, context);
  reportEnd(round, partition, context);
}

/**
 * Asks until the engine accepts a guess, or input ends. A refused guess starts
 * no round, so asking again is safe.
 *
 * @param {Partition} partition
 * @param {number} playerCount
 * @param {Terminal} terminal
 * @returns {Promise<Round | null>} Null when input ended.
 */
async function askForGuess(partition, playerCount, terminal) {
  for (;;) {
    const line = await terminal.ask(text("guess.prompt"));
    if (line === null) {
      return null;
    }
    const guess = readItems(line);
    if (guess === null) {
      terminal.print(text("play.notNumbers"));
      continue;
    }
    const round = tryGuess(partition, guess, playerCount, terminal);
    if (round !== null) {
      return round;
    }
  }
}

/**
 * @param {Partition} partition
 * @param {number[]} guess
 * @param {number} playerCount
 * @param {Terminal} terminal
 * @returns {Round | null} Null when the engine refused the guess.
 */
function tryGuess(partition, guess, playerCount, terminal) {
  const action = startMainAction(GuessAction, CLIENT_POSITION, false);
  try {
    return startGuessingResponseRound(partition, action, guess, playerCount);
  } catch (error) {
    if (!(error instanceof InvalidGuess)) {
      throw error;
    }
    terminal.print(text("guess.invalid", { reason: error.reason }));
    return null;
  }
}

/**
 * @param {Round} round
 * @param {Partition} partition
 * @param {CommandContext} context
 */
function playOpponentResponses(round, partition, { terminal, randomInteger }) {
  while (!isGuessingResponseRoundOver(round)) {
    const position = currentResponder(round);
    const response = randomResponse(round, partition, randomInteger);
    playGuessingResponseTurn(round, partition, response);
    const key =
      response.type === ResponseType.Show
        ? "play.playerShows"
        : "play.playerSkips";
    terminal.print(text(key, { position, item: response.item }));
  }
}

/**
 * The opponents' sets stay hidden until here.
 *
 * @param {Round} round A finished one.
 * @param {Partition} partition
 * @param {CommandContext} context
 */
function reportEnd(round, partition, { terminal, debugLog }) {
  const outcome = outcomeOfGuessingResponseRound(round);
  const { shownBy, shownItem } = guessOutcomeSeenBy(outcome, CLIENT_POSITION);
  terminal.print(formatSets(partition).join("\n"));
  terminal.print(formatShown(shownBy, shownItem));
  debugLog("play.end", { shownBy, shownItem });
}
