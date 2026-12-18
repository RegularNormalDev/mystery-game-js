// An interactive final-answer match: the client is player 1, opponents answer at random.
// The engine decides every outcome; this file only asks and reports.
import {
  InvalidFinalAnswer,
  FinalAnswerPlayerStatus,
  SubsetKind,
  buildGlobalItemSet,
  createSubset,
  currentPlayer,
  isFinalAnswerMatchOver,
  partitionItemSet,
  pickRandomItems,
  playFinalAnswerTurn,
  startFinalAnswerMatch,
  validateFinalAnswerConfig,
} from "mystery-game-engine";

import { splitLine } from "../shared/arguments.js";
import { formatItems } from "../shared/output.js";
import { text } from "../shared/texts.js";

/** @typedef {import("../shared/commands.js").CommandContext} CommandContext */
/** @typedef {import("../shared/arguments.js").CommandOptions} CommandOptions */
/**
 * @typedef {object} PlayState
 * @property {ReturnType<typeof partitionItemSet>} partition
 * @property {number[]} finalAnswerSet
 * @property {ReturnType<typeof startFinalAnswerMatch>} match
 * @property {Set<number>} answeredPositions Players who gave a judged answer.
 */

/**
 * @example
 * await playFinalAnswerMatch({ global: 10, "final-answer-set": 3, players: 4 }, context);
 *
 * @param {CommandOptions} options
 * @param {CommandContext} context
 * @returns {Promise<void>}
 */
export async function playFinalAnswerMatch(options, context) {
  const state = setUpFinalAnswerMatch(options, context);
  if (state === null) {
    return;
  }
  const answered = await playClientFinalAnswerTurn(state, context);
  if (!answered) {
    context.terminal.print(text("finalAnswer.noAnswer"));
    return;
  }
  playOpponentFinalAnswerTurns(state, context);
  reportEnd(state, context);
}

/**
 * @param {CommandOptions} options
 * @param {CommandContext} context
 * @returns {PlayState | null} Null when the engine rejects the sizes.
 */
function setUpFinalAnswerMatch(options, context) {
  const sizes = {
    globalSize: options.global,
    finalAnswerSetSize: options["final-answer-set"],
    playerCount: options.players,
  };
  const check = validateFinalAnswerConfig(sizes);
  if (check.status !== "Valid") {
    context.terminal.print(text("play.cannotPlay", { reason: check.reason }));
    return null;
  }
  return drawFinalAnswerMatch(sizes, context);
}

/**
 * Draws the Final Answer Set for valid sizes and tells the player the rules.
 *
 * @param {{ globalSize: number, finalAnswerSetSize: number, playerCount: number }} sizes
 * @param {CommandContext} context
 * @returns {PlayState}
 */
function drawFinalAnswerMatch(sizes, { terminal, randomInteger, debugLog }) {
  const globalItemSet = buildGlobalItemSet(sizes.globalSize);
  const finalAnswerSet = pickRandomItems(
    globalItemSet,
    sizes.finalAnswerSetSize,
    randomInteger,
  );
  debugLog("play.start", { sizes, finalAnswerSet });
  announceMatch(terminal, sizes, globalItemSet);
  return {
    partition: partitionWithFinalAnswerSet(globalItemSet, finalAnswerSet),
    finalAnswerSet,
    match: startFinalAnswerMatch(sizes.playerCount),
    answeredPositions: new Set(),
  };
}

/**
 * @param {import("../shared/commands.js").Terminal} terminal
 * @param {{ finalAnswerSetSize: number, playerCount: number }} sizes
 * @param {number[]} globalItemSet
 */
function announceMatch(terminal, sizes, globalItemSet) {
  terminal.print(
    text("play.globalItemSet", { items: formatItems(globalItemSet) }),
  );
  terminal.print(
    text("finalAnswer.pick", {
      size: sizes.finalAnswerSetSize,
      players: sizes.playerCount,
    }),
  );
}

/**
 * @param {number[]} globalItemSet
 * @param {number[]} finalAnswerSet Drawn from the global set.
 * @returns {ReturnType<typeof partitionItemSet>}
 */
function partitionWithFinalAnswerSet(globalItemSet, finalAnswerSet) {
  const kind = SubsetKind.FinalAnswerSet;
  const subset = createSubset(globalItemSet, kind, finalAnswerSet);
  return partitionItemSet(globalItemSet, [subset]);
}

/**
 * Asks until the engine accepts an answer for judging, or input ends. An
 * invalid answer changes no state in the engine, so asking again is safe.
 *
 * @param {PlayState} state
 * @param {CommandContext} context
 * @returns {Promise<boolean>} False when input ended.
 */
async function playClientFinalAnswerTurn(state, { terminal }) {
  for (;;) {
    const line = await terminal.ask(text("finalAnswer.prompt"));
    if (line === null) {
      return false;
    }
    const answer = readFinalAnswer(line);
    if (answer === null) {
      terminal.print(text("finalAnswer.notNumbers"));
      continue;
    }
    if (tryFinalAnswerTurn(state, answer, terminal)) {
      return true;
    }
  }
}

/**
 * @param {string} line
 * @returns {number[] | null} Null when a word is not a whole number.
 */
function readFinalAnswer(line) {
  const words = splitLine(line.replaceAll(",", " "));
  if (!words.every((word) => /^-?\d+$/.test(word))) {
    return null;
  }
  return words.map(Number);
}

/**
 * @param {PlayState} state
 * @param {number[]} answer
 * @param {import("../shared/commands.js").Terminal} terminal
 * @returns {boolean} False when the engine rejected the answer as invalid.
 */
function tryFinalAnswerTurn(state, answer, terminal) {
  const position = currentPlayer(state.match).position;
  try {
    playFinalAnswerTurn(state.match, state.partition, answer);
  } catch (error) {
    if (!(error instanceof InvalidFinalAnswer)) {
      throw error;
    }
    terminal.print(text("finalAnswer.invalid", { reason: error.reason }));
    return false;
  }
  reportTurn(state, position, answer, terminal);
  return true;
}

/**
 * @param {PlayState} state
 * @param {CommandContext} context
 */
function playOpponentFinalAnswerTurns(state, { terminal, randomInteger }) {
  const { partition, finalAnswerSet, match } = state;
  while (!isFinalAnswerMatchOver(match)) {
    const position = currentPlayer(match).position;
    const answer = pickRandomItems(
      partition.globalItemSet,
      finalAnswerSet.length,
      randomInteger,
    );
    playFinalAnswerTurn(match, partition, answer);
    reportTurn(state, position, answer, terminal);
  }
}

/**
 * @param {PlayState} state
 * @param {number} position
 * @param {number[]} answer
 * @param {import("../shared/commands.js").Terminal} terminal
 */
function reportTurn(state, position, answer, terminal) {
  state.answeredPositions.add(position);
  const status = state.match.players[position - 1].status;
  terminal.print(
    text("finalAnswer.playerAnswers", {
      position,
      items: formatItems(answer),
      status,
    }),
  );
}

/**
 * @param {PlayState} state
 * @param {CommandContext} context
 */
function reportEnd(state, { terminal, debugLog }) {
  const { match, finalAnswerSet, answeredPositions } = state;
  const winner = match.players.find(
    (player) => player.status === FinalAnswerPlayerStatus.Winner,
  );
  if (!answeredPositions.has(winner.position)) {
    terminal.print(
      text("finalAnswer.lastPlayer", { position: winner.position }),
    );
  }
  terminal.print(
    text("finalAnswer.answerSet", { items: formatItems(finalAnswerSet) }),
  );
  terminal.print(text("finalAnswer.winner", { position: winner.position }));
  debugLog("play.end", { winnerPosition: winner.position });
}
