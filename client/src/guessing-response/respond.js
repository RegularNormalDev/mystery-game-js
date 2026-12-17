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
const RESPONDER_POSITION = 1;
const OTHER_POSITION = 2;
const SKIP_WORD = "skip";

/**
 * The responder is player 1, holding `--held`. `--others` is the Player Set of
 * player 2 and `--correct` the Final Answer Set; both only make the partition
 * look like a game. Without `--reply` it shows the allowed responses.
 *
 * @example
 * respondToGuess({ global: 8, held: [3, 4, 5], guessed: [1, 4], reply: "4" }, context);
 * // prints "Matching items: 4" and "Response accepted: Show 4"
 *
 * @param {CommandOptions} options Needs held and guessed.
 * @param {CommandContext} context
 * @returns {number | void} 1 when the engine rejects the sets or breaks a precondition.
 * @throws {Error} When a list is missing or the reply is not an item or skip.
 */
export function respondToGuess(options, context) {
  const { held, guessed, reply } = options;
  const { terminal } = context;
  if (held === undefined || guessed === undefined) {
    throw new Error(text("errors.respondNeedsLists"));
  }
  const response = readReply(reply);
  terminal.print(text("respond.playerSet", { items: formatItems(held) }));
  terminal.print(text("result.guess", { items: formatItems(guessed) }));
  try {
    return respondInPartition(options, response, context);
  } catch (error) {
    return reportRejection(error, terminal);
  }
}

/**
 * @param {string} reply "skip", an item number, or "" for no reply.
 * @returns {{ type: string, item?: number } | null} Null when there is no reply.
 * @throws {Error} When the reply is neither an item nor skip.
 */
function readReply(reply) {
  if (reply === "") {
    return null;
  }
  if (reply.toLowerCase() === SKIP_WORD) {
    return { type: ResponseType.Skip };
  }
  if (!/^-?\d+$/.test(reply)) {
    throw new Error(text("errors.badReply", { value: reply }));
  }
  return { type: ResponseType.Show, item: Number(reply) };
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
  showAllowed(partition, options.guessed, context);
  if (response !== null) {
    const accepted = acceptResponse(
      partition,
      RESPONDER_POSITION,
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
function showAllowed(partition, guessed, { terminal, debugLog }) {
  const matching = matchingItems(partition, RESPONDER_POSITION, guessed);
  const allowed = allowedResponses(matching).map(describeResponse);
  debugLog("respond.result", { matching, allowed });
  terminal.print(text("respond.matching", { items: formatItems(matching) }));
  terminal.print(text("respond.allowed", { responses: allowed.join(", ") }));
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
    [SubsetKind.PlayerSet, held, RESPONDER_POSITION],
    [SubsetKind.PlayerSet, others, OTHER_POSITION],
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
