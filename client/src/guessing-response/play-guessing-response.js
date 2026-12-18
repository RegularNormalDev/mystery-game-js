// An interactive guessing response round: the client is player 1, opponents
// respond at random. The engine sets the round up and judges every response.
import {
  InvalidResponse,
  ResponseType,
  buildGlobalItemSet,
  currentPlayer,
  dealPlayerSets,
  isGuessingResponseRoundOver,
  partitionItemSet,
  pickRandomItems,
  playGuessingResponseTurn,
  randomOpponentResponse,
  startGuessingResponseRound,
  validateGuessingResponseConfig,
} from "mystery-game-engine";

import { formatItems } from "../shared/output.js";
import { formatPlayerSets, formatShown } from "./output.js";
import { text } from "../shared/texts.js";

/** @typedef {import("../shared/commands.js").CommandContext} CommandContext */
/** @typedef {import("../shared/commands.js").Terminal} Terminal */
/** @typedef {import("../shared/arguments.js").CommandOptions} CommandOptions */
/** @typedef {{ type: string, item?: number }} Response */
/**
 * @typedef {object} PlayState
 * @property {ReturnType<typeof partitionItemSet>} partition
 * @property {ReturnType<typeof startGuessingResponseRound>} round
 */
/**
 * @typedef {object} RoundSizes
 * @property {number} globalSize
 * @property {number} playerCount
 * @property {number} playerSetSize
 * @property {number} guessSize
 */

/**
 * @example
 * await playGuessingResponse({ global: 10, players: 4, "player-set": 2,
 *   guess: 3 }, context);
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
    playerSetSize: options["player-set"],
    guessSize: options.guess,
  };
  const check = validateGuessingResponseConfig(sizes);
  if (check.status !== "Valid") {
    context.terminal.print(text("play.cannotPlay", { reason: check.reason }));
    return null;
  }
  return drawRound(sizes, context);
}

/**
 * Draws the Player Sets and then the guess, in the order a scenario does, so a
 * seed gives the same round in both.
 *
 * @param {RoundSizes} sizes Valid ones.
 * @param {CommandContext} context
 * @returns {PlayState}
 */
function drawRound(sizes, { terminal, randomInteger, debugLog }) {
  const { playerCount, playerSetSize, guessSize } = sizes;
  const items = buildGlobalItemSet(sizes.globalSize);
  const partition = partitionItemSet(
    items,
    dealPlayerSets(items, playerCount, playerSetSize, randomInteger),
  );
  const guess = pickRandomItems(items, guessSize, randomInteger);
  debugLog("play.start", { sizes, guess, subsets: partition.subsets });
  const own = formatItems(partition.subsets[0].items);
  terminal.print(text("play.globalItemSet", { items: formatItems(items) }));
  terminal.print(
    text("guessingResponse.youArePlayer", { players: playerCount, own }),
  );
  terminal.print(text("result.guess", { items: formatItems(guess) }));
  return {
    partition,
    round: startGuessingResponseRound(playerCount, guess),
  };
}

/**
 * @param {PlayState} state
 * @param {CommandContext} context
 * @returns {Promise<boolean>} False when input ended.
 */
async function playResponseTurns(state, { terminal, randomInteger }) {
  const { partition, round } = state;
  while (!isGuessingResponseRoundOver(round)) {
    const { position } = currentPlayer(round.turns);
    if (position !== 1) {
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
    playAndReport(state, 1, response, terminal);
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
  const shows = response.type === ResponseType.Show;
  terminal.print(
    text(
      shows ? "guessingResponse.playerShows" : "guessingResponse.playerSkips",
      {
        position,
        item: response.item,
      },
    ),
  );
}

/**
 * The other players' sets stay hidden until here.
 *
 * @param {PlayState} state
 * @param {CommandContext} context
 */
function reportEnd({ partition, round }, { terminal, debugLog }) {
  const { shownBy, shownItem } = round;
  terminal.print(formatPlayerSets(partition).join("\n"));
  terminal.print(formatShown(shownBy, shownItem));
  debugLog("play.end", { shownBy, shownItem });
}
