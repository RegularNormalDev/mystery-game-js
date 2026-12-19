// Builds subsets of a Global Item Set and partitions them with the engine's
// item-collection rules, so the module can be tried by hand and from
// Playwright. Subsets are written as kind[@owner]:items, joined by "/", such
// as final-answer-set:1/player-set@1:2,3.
import {
  ScenarioStatus,
  SubsetKind,
  buildGlobalItemSet,
  createSubset,
  findSubset,
  partitionItemSet,
} from "mystery-game-engine";

import { formatItems } from "../shared/output.js";
import { text } from "../shared/texts.js";

/** @typedef {import("../shared/commands.js").CommandContext} CommandContext */
/** @typedef {import("../shared/arguments.js").CommandOptions} CommandOptions */
/** @typedef {{ kind: string, items: number[], ownerPosition: number | null }} SubsetRecord */

const NO_SUBSETS_WORDS = ["none", "[]"];
const WRITTEN_SUBSET = /^([A-Za-z][\w-]*)(?:@(-?\d+))?:(.*)$/;
const ITEMS = /^(\[\]|-?\d+(,-?\d+)*)?$/;
const KIND_BY_NAME = {
  "final-answer-set": SubsetKind.FinalAnswerSet,
  "player-set": SubsetKind.PlayerSet,
  remaining: SubsetKind.RemainingItemSet,
};
const NAME_BY_KIND = Object.fromEntries(
  Object.entries(KIND_BY_NAME).map(([name, kind]) => [kind, name]),
);
const PRECONDITION_FAILED_CODE = 1;

/**
 * @example
 * partitionItems({ global: 5, subsets: "final-answer-set:1/player-set@1:2", find: "", raw: false }, context);
 * // prints "Subset final-answer-set: 1", "Subset player-set@1: 2" and "Remaining Item Set: 3 4 5"
 *
 * @param {CommandOptions} options Needs subsets.
 * @param {CommandContext} context
 * @returns {number | void} 1 when the Global Item Set breaks its precondition.
 * @throws {Error} When the subsets are missing or badly written.
 */
export function partitionItems(options, context) {
  if (options.subsets === "") {
    throw new Error(text("errors.partitionNeedsSubsets"));
  }
  const records = parseSubsets(options.subsets);
  try {
    return partitionInEngine(options, records, context);
  } catch (error) {
    // The engine's assert preconditions throw a plain Error; other error types
    // are bugs and must not be shown as a game result.
    if (error?.constructor !== Error) {
      throw error;
    }
    context.terminal.print(
      text("result.precondition", { message: error.message }),
    );
    return PRECONDITION_FAILED_CODE;
  }
}

/**
 * @param {CommandOptions} options
 * @param {SubsetRecord[]} records
 * @param {CommandContext} context
 * @returns {void}
 */
function partitionInEngine(
  { global, items, find, raw },
  records,
  { terminal },
) {
  const globalItemSet = items ?? buildGlobalItemSet(global);
  printGlobal(globalItemSet, terminal);
  const subsets = raw ? records : createSubsets(globalItemSet, records);
  if (subsets.status === ScenarioStatus.Invalid) {
    terminal.print(text("partition.invalidSubset", { reason: subsets.reason }));
    return;
  }
  const partition = partitionAndShow(globalItemSet, subsets, terminal);
  if (partition === null) {
    return;
  }
  printOutcome(partition, find, terminal);
}

/**
 * @param {object} partition
 * @param {string} find kind[@owner] to look up, or "" for none.
 * @param {import("../shared/commands.js").Terminal} terminal
 */
function printOutcome(partition, find, terminal) {
  terminal.print(
    text("play.remaining", { items: formatItems(partition.remainingItemSet) }),
  );
  if (find !== "") {
    terminal.print(describeFound(partition, parseKindAndOwner(find)));
  }
}

/**
 * @param {number[]} globalItemSet
 * @param {import("../shared/commands.js").Terminal} terminal
 */
function printGlobal(globalItemSet, terminal) {
  terminal.print(
    text("play.globalItemSet", { items: formatItems(globalItemSet) }),
  );
}

/**
 * @param {number[]} globalItemSet
 * @param {SubsetRecord[]} subsets
 * @param {import("../shared/commands.js").Terminal} terminal
 * @returns {object | null} The partition, or null after printing why not.
 */
function partitionAndShow(globalItemSet, subsets, terminal) {
  subsets.forEach((subset) =>
    terminal.print(describeSubset("partition.subset", subset)),
  );
  const partition = partitionItemSet(globalItemSet, subsets);
  if (partition.status !== ScenarioStatus.Invalid) {
    return partition;
  }
  terminal.print(
    text("partition.invalidPartition", { reason: partition.reason }),
  );
  return null;
}

/**
 * @param {number[]} globalItemSet
 * @param {SubsetRecord[]} records
 * @returns {SubsetRecord[] | { status: string, reason: string }} The subsets,
 *   or the first thing the engine says is invalid.
 */
function createSubsets(globalItemSet, records) {
  const made = records.map(({ kind, items, ownerPosition }) =>
    createSubset(globalItemSet, kind, items, ownerPosition),
  );
  return made.find(({ status }) => status === ScenarioStatus.Invalid) ?? made;
}

/**
 * @param {object} partition
 * @param {{ kind: string, ownerPosition: number | null }} wanted
 * @returns {string}
 */
function describeFound(partition, { kind, ownerPosition }) {
  const found = findSubset(partition, kind, ownerPosition);
  return found === null
    ? text("partition.notFound")
    : describeSubset("partition.found", found);
}

/**
 * @param {string} key
 * @param {SubsetRecord} subset
 * @returns {string}
 */
function describeSubset(key, { kind, items, ownerPosition }) {
  const owner = ownerPosition === null ? "" : `@${ownerPosition}`;
  const label = `${NAME_BY_KIND[kind] ?? kind}${owner}`;
  return text(key, { label, items: formatItems(items) });
}

/**
 * @param {string} value Subsets written kind[@owner]:items and joined by "/", or none.
 * @returns {SubsetRecord[]}
 * @throws {Error} When a subset is not written kind[@owner]:items.
 */
function parseSubsets(value) {
  if (NO_SUBSETS_WORDS.includes(value)) {
    return [];
  }
  return value.split("/").map((written) => {
    const match = WRITTEN_SUBSET.exec(written);
    if (match === null) {
      throw new Error(text("errors.badSubsets", { value: written }));
    }
    const [, name, owner, items] = match;
    if (!ITEMS.test(items)) {
      throw new Error(text("errors.badSubsets", { value: written }));
    }
    return {
      kind: KIND_BY_NAME[name] ?? name,
      items: parseItems(items),
      ownerPosition: owner === undefined ? null : Number(owner),
    };
  });
}

/**
 * @param {string | undefined} items Comma separated, "[]", "" or nothing.
 * @returns {number[]}
 */
function parseItems(items) {
  return items === undefined || items === "" || items === "[]"
    ? []
    : items.split(",").map(Number);
}

/**
 * @param {string} value kind[@owner], as in --find player-set@2.
 * @returns {{ kind: string, ownerPosition: number | null }}
 * @throws {Error} When it is not kind[@owner].
 */
function parseKindAndOwner(value) {
  const [record] = parseSubsets(`${value}:[]`);
  return { kind: record.kind, ownerPosition: record.ownerPosition };
}
