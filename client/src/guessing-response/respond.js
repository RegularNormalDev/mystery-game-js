// Asks the engine how a player may respond to one guess, and optionally checks
// one response, so the guessing-response rules can be tried by hand and from
// Playwright.
import {
  InvalidGuess,
  InvalidResponse,
  ResponseType,
  ScenarioStatus,
  SubsetKind,
  acceptResponse,
  allowedResponses,
  buildGlobalItemSet,
  createSubset,
  matchingItems,
  partitionItemSet,
} from "mystery-game-engine";

import { formatItems } from "../shared/output.js";
import { text } from "../shared/texts.js";

/** @typedef {import("../shared/commands.js").CommandContext} CommandContext */
/** @typedef {import("../shared/arguments.js").CommandOptions} CommandOptions */

const REJECTED_CODE = 1;
const HELD_POSITION = 1;
const OTHERS_POSITION = 2;

/**
 * Player 1 holds `--held` and player 2 `--others`; `--responder` says which
 * player answers (default 1). `--correct` is the Final Answer Set; both only make the partition
 * look like a game. Without `--show` or `--skip` it shows the allowed responses.
 *
 * @example
 * respondToGuess({ global: 8, held: [3, 4, 5], guessed: [1, 4], show: 4 }, context);
 * // prints "Matching items: 4" and "Response accepted: Show 4"
 *
 * @param {CommandOptions} options Needs held and guessed.
 * @param {CommandContext} context
 * @returns {number | void} 1 when the engine rejects the sets or breaks a precondition.
 * @throws {Error} When a list is missing, or --show and --skip are both given.
 */
export function respondToGuess(options, context) {
  const { held, guessed } = options;
  const { terminal } = context;
  if (held === undefined || guessed === undefined) {
    throw new Error(text("errors.respondNeedsLists"));
  }
  const response = chosenResponse(options);
  terminal.print(text("respond.responder", { position: options.responder }));
  terminal.print(
    text("respond.playerSet", { items: formatItems(setOfResponder(options)) }),
  );
  terminal.print(text("result.guess", { items: formatItems(guessed) }));
  try {
    return respondInPartition(options, response, context);
  } catch (error) {
    return reportRejection(error, terminal);
  }
}

/**
 * @param {CommandOptions} options
 * @returns {{ type: string, item?: number } | null} The response to check, or
 *   null when neither --show nor --skip was given.
 * @throws {Error} When both were given.
 */
function chosenResponse({ show, skip }) {
  if (skip && show !== undefined) {
    throw new Error(text("errors.showAndSkip"));
  }
  if (skip) {
    return { type: ResponseType.Skip };
  }
  return show === undefined ? null : { type: ResponseType.Show, item: show };
}

/**
 * @param {CommandOptions} options
 * @param {{ type: string, item?: number } | null} response
 * @param {CommandContext} context
 * @returns {number | void}
 */
function respondInPartition(options, response, context) {
  const { terminal } = context;
  const partition = buildPartition(options);
  if (partition.status === ScenarioStatus.Invalid) {
    terminal.print(text("respond.cannotRespond", { reason: partition.reason }));
    return REJECTED_CODE;
  }
  showAllowed(partition, options, context);
  if (response !== null) {
    const accepted = acceptResponse(
      partition,
      options.responder,
      options.guessed,
      response,
    );
    terminal.print(
      text("respond.accepted", { response: describeResponse(accepted) }),
    );
  }
}

/**
 * @param {object} partition
 * @param {number[]} guessed
 * @param {CommandContext} context
 * @throws {InvalidGuess} When the guess breaks the item rules.
 */
function showAllowed(
  partition,
  { responder, guessed },
  { terminal, debugLog },
) {
  const matching = matchingItems(partition, responder, guessed);
  const allowed = allowedResponses(matching).map(describeResponse);
  debugLog("respond.result", { matching, allowed });
  terminal.print(text("respond.matching", { items: formatItems(matching) }));
  terminal.print(text("respond.allowed", { responses: allowed.join(", ") }));
}

/**
 * @param {CommandOptions} options
 * @returns {number[]} The Player Set the responder holds, or none when the
 *   responder's position is not one the command gives a set.
 */
function setOfResponder({ responder, held, others }) {
  const sets = { [HELD_POSITION]: held, [OTHERS_POSITION]: others };
  return sets[responder] ?? [];
}

/**
 * @param {CommandOptions} options
 * @returns {object} The partition, or what the engine says is invalid.
 * @throws {Error} When the Global Item Set breaks its precondition.
 */
function buildPartition({ global, correct, held, others }) {
  const globalItemSet = buildGlobalItemSet(global);
  const subsets = [
    [SubsetKind.FinalAnswerSet, correct, null],
    [SubsetKind.PlayerSet, held, HELD_POSITION],
    [SubsetKind.PlayerSet, others, OTHERS_POSITION],
  ]
    .filter(([, items]) => items !== undefined)
    .map(([kind, items, owner]) =>
      createSubset(globalItemSet, kind, items, owner),
    );
  const broken = subsets.find(
    ({ status }) => status === ScenarioStatus.Invalid,
  );
  return broken ?? partitionItemSet(globalItemSet, subsets);
}

/**
 * @param {{ type: string, item?: number }} response
 * @returns {string}
 */
function describeResponse({ type, item }) {
  return type === ResponseType.Skip
    ? text("respond.skip")
    : text("respond.show", { item });
}

/**
 * @param {unknown} error
 * @param {import("../shared/commands.js").Terminal} terminal
 * @returns {number | void}
 * @throws {unknown} Anything that is not an engine rejection.
 */
function reportRejection(error, terminal) {
  if (error instanceof InvalidGuess) {
    terminal.print(text("respond.invalidGuess", { reason: error.reason }));
    return;
  }
  if (error instanceof InvalidResponse) {
    terminal.print(text("respond.invalidResponse", { reason: error.reason }));
    return;
  }
  // The engine's assert preconditions throw a plain Error; other error types
  // are bugs and must not be shown as a game result.
  if (error?.constructor !== Error) {
    throw error;
  }
  terminal.print(text("result.precondition", { message: error.message }));
  return REJECTED_CODE;
}
