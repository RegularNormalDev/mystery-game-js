// An interactive guessing response round: player 1 guesses at random and the
// client is player 2, asked first. The engine sets the round up, judges every
// response and says what the client may see.
import {
  GuessAction,
  Hidden,
  InvalidResponse,
  ResponseType,
  currentResponder,
  dealSets,
  guessOutcomeSeenBy,
  isGuessingResponseRoundOver,
  outcomeOfGuessingResponseRound,
  pickRandomItems,
  playGuessingResponseTurn,
  randomOpponentResponse,
  startGuessingResponseRound,
  startMainAction,
  validateSetSizes,
} from "mystery-game-engine";

import { formatItems } from "../shared/output.js";
import { formatSets, formatShown } from "./output.js";
import { text } from "../shared/texts.js";

/** @typedef {import("../shared/commands.js").CommandContext} CommandContext */
/** @typedef {import("../shared/commands.js").Terminal} Terminal */
/** @typedef {import("../shared/arguments.js").CommandOptions} CommandOptions */
/** @typedef {{ type: string, item?: number }} Response */

const GUESSER_POSITION = 1;
const CLIENT_POSITION = 2;
/**
 * @typedef {object} PlayState
 * @property {ReturnType<typeof dealSets>} partition
 * @property {ReturnType<typeof startGuessingResponseRound>} round
 */
/**
 * @typedef {object} RoundSizes
 * @property {number} globalSize
 * @property {number} playerCount
 * @property {number} finalAnswerSetSize
 * @property {number} playerSetSize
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
  const state = setUpRound(options, context);
  if (state === null) {
    return;
  }
  const finished = await playResponseTurns(state, context);
  if (!finished) {
    context.terminal.print(text("guessingResponse.noResponse"));
    return;
  }
  reportEnd(state, context);
}

/**
 * @param {CommandOptions} options
 * @param {CommandContext} context
 * @returns {PlayState | null} Null when the engine rejects the sizes.
 */
function setUpRound(options, context) {
  const sizes = {
    globalSize: options.global,
    playerCount: options.players,
    finalAnswerSetSize: options["final-answer-set"],
    playerSetSize: options["player-set"],
  };
  const check = validateSetSizes(sizes);
  if (check.status !== "Valid") {
    context.terminal.print(text("play.cannotPlay", { reason: check.reason }));
    return null;
  }
  return drawRound(sizes, context);
}

/**
 * Deals the sets and then draws the guess, in the order a scenario does, so a
 * seed gives the same round in both.
 *
 * @param {RoundSizes} sizes Valid ones.
 * @param {CommandContext} context
 * @returns {PlayState}
 */
function drawRound(sizes, { terminal, randomInteger, debugLog }) {
  const partition = dealSets(sizes, randomInteger);
  const guess = pickRandomItems(
    partition.globalItemSet,
    sizes.finalAnswerSetSize,
    randomInteger,
  );
  debugLog("play.start", { sizes, guess, subsets: partition.subsets });
  announceRound(partition, sizes.playerCount, guess, terminal);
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
 * The client sees its own set only.
 *
 * @param {PlayState["partition"]} partition
 * @param {number} playerCount
 * @param {number[]} guess
 * @param {Terminal} terminal
 */
function announceRound(partition, playerCount, guess, terminal) {
  const { items } = partition.subsets.find(
    ({ ownerPosition }) => ownerPosition === CLIENT_POSITION,
  );
  const all = formatItems(partition.globalItemSet);
  terminal.print(text("play.globalItemSet", { items: all }));
  terminal.print(
    text("guessingResponse.youArePlayer", {
      players: playerCount,
      own: formatItems(items),
    }),
  );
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
      const response = randomOpponentResponse(
        partition,
        position,
        round.guess,
        randomInteger,
      );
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
 * @param {string} line
 * @returns {Response | null} Null when it is neither an item nor "skip".
 */
function readResponse(line) {
  const word = line.trim().toLowerCase();
  if (word === "skip") {
    return { type: ResponseType.Skip };
  }
  if (!/^-?\d+$/.test(word)) {
    return null;
  }
  return { type: ResponseType.Show, item: Number(word) };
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
    text(responseKey(position, response), { position, item: response.item }),
  );
}

/**
 * The client only learns the item it shows itself.
 *
 * @param {number} position
 * @param {Response} response
 * @returns {string} The key of the sentence that reports it.
 */
function responseKey(position, { type }) {
  if (type !== ResponseType.Show) {
    return "guessingResponse.playerSkips";
  }
  return position === CLIENT_POSITION
    ? "guessingResponse.playerShows"
    : "guessingResponse.playerShowsHidden";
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
