// An interactive match: the client is player 1 and picks a guess or a Final
// Answer on each turn, against random opponents. The engine's connected-config
// runs it; this file only asks and reports.
import {
  FinalAnswerOutcome,
  ScenarioStatus,
  distributeItems,
} from "mystery-game-engine";

import { readRoundSizes } from "../shared/round/guess-round.js";
import { formatItems } from "../shared/formatting.js";
import { createRandomSource } from "../shared/random-source.js";
import { text } from "../shared/texts.js";
import { MOVE_INPUTS } from "./moves.js";
import { formatTurn } from "./match-output.js";
import { replayMatch } from "./replay.js";

/** @typedef {import("../commands.js").CommandContext} CommandContext */
/** @typedef {import("../commands.js").Terminal} Terminal */
/** @typedef {import("../shared/command-line/arguments.js").CommandOptions} CommandOptions */
/** @typedef {import("../shared/round/guess-round.js").RoundSizes} RoundSizes */
/** @typedef {import("./replay.js").MoveRequest} MoveRequest */
/** @typedef {import("./replay.js").MatchResult} MatchResult */

const CLIENT_POSITION = 1;
const SEED_LIMIT = 999999;

/**
 * @example
 * await playMatch({ global: 10, players: 4, "final-answer-set": 3,
 *   "player-set": 1, seed: 7 }, context);
 *
 * @param {CommandOptions} options
 * @param {CommandContext} context
 * @returns {Promise<void>}
 */
export async function playMatch(options, context) {
  const sizes = readRoundSizes(options, context.terminal);
  if (sizes === null) {
    return;
  }
  const seed = options.seed ?? context.randomInteger(1, SEED_LIMIT);
  logStart(sizes, seed, context);
  const result = await playMoves(sizes, seed, context.terminal);
  if (result === null) {
    context.terminal.print(text("match.noMove"));
    return;
  }
  reportEnd(result, context);
}

/**
 * The same seed distributes the same items in every replay.
 *
 * @param {RoundSizes} sizes
 * @param {number} seed
 * @param {CommandContext} context
 */
function logStart(sizes, seed, { debugLog }) {
  const partition = distributeItems(sizes, createRandomSource(seed));
  const { subsets, remainingItemSet } = partition;
  debugLog("play.start", { sizes, seed, subsets, remainingItemSet });
}

/**
 * @param {RoundSizes} sizes
 * @param {number} seed
 * @param {Terminal} terminal
 * @returns {Promise<MatchResult | null>} Null when input ended.
 */
async function playMoves(sizes, seed, terminal) {
  const moves = [];
  const report = createReporter(terminal);
  for (;;) {
    const { request, result } = replayMatch(sizes, seed, moves);
    if (result?.status === ScenarioStatus.Completed) {
      return reportLastTurns(report, result);
    }
    if (result) {
      refuseLastMove(moves, result.reason, terminal);
      continue;
    }
    report.turns(request.view);
    const move = await askForMove(request, terminal);
    if (move === null) {
      return null;
    }
    moves.push(move);
  }
}

/**
 * @param {ReturnType<typeof createReporter>} report
 * @param {MatchResult} result A completed one.
 * @returns {MatchResult}
 */
function reportLastTurns(report, result) {
  report.turns(result.seenBy[CLIENT_POSITION - 1]);
  return result;
}

/**
 * @param {object[]} moves Loses its last one, which the engine refused.
 * @param {string} reason
 * @param {Terminal} terminal
 */
function refuseLastMove(moves, reason, terminal) {
  moves.pop();
  terminal.print(text("match.invalid", { reason }));
}

/**
 * Every replay sees the earlier turns again, so each is printed only once.
 *
 * @param {Terminal} terminal
 * @returns {{ turns: (view: MoveRequest["view"]) => void }}
 */
function createReporter(terminal) {
  let printed = null;
  return {
    turns: (view) => {
      if (printed === null) {
        announce(view, terminal);
        printed = 0;
      }
      view.playedTurns
        .slice(printed)
        .forEach((turn) => terminal.print(formatTurn(turn)));
      printed = view.playedTurns.length;
    },
  };
}

/**
 * @param {MoveRequest["view"]} view
 * @param {Terminal} terminal
 */
function announce(view, terminal) {
  const all = formatItems(view.globalItemSet);
  terminal.print(text("play.globalItemSet", { items: all }));
  terminal.print(
    text("match.youArePlayer", {
      players: view.players.length,
      own: formatItems(view.playerSet),
    }),
  );
}

/**
 * Asks until the line reads as a move, or input ends.
 *
 * @param {MoveRequest} request
 * @param {Terminal} terminal
 * @returns {Promise<object | null>}
 */
async function askForMove({ view, guess }, terminal) {
  const input = MOVE_INPUTS[guess === null ? "action" : "response"];
  if (guess !== null) {
    const position = view.currentPosition;
    const items = formatItems(guess);
    terminal.print(text("match.asked", { position, items }));
  }
  for (;;) {
    const line = await terminal.ask(text(input.prompt));
    if (line === null) {
      return null;
    }
    const move = input.read(line);
    if (move !== null) {
      return move;
    }
    terminal.print(text(input.hint));
  }
}

/**
 * @param {MatchResult} result A completed one.
 * @param {CommandContext} context
 */
function reportEnd(result, { terminal, debugLog }) {
  const { winnerPosition, playedTurns, partition } = result;
  const answered = playedTurns.some(
    ({ outcome }) => outcome === FinalAnswerOutcome.Won,
  );
  if (!answered) {
    terminal.print(
      text("finalAnswer.lastPlayer", { position: winnerPosition }),
    );
  }
  const [finalAnswerSet] = partition.subsets;
  const items = formatItems(finalAnswerSet.items);
  terminal.print(text("finalAnswer.answerSet", { items }));
  terminal.print(text("finalAnswer.winner", { position: winnerPosition }));
  debugLog("play.end", { winnerPosition });
}
