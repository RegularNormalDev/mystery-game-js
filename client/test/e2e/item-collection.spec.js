// Evidence that the engine's item-collection cases hold from the client side.
// Each case of prototype/deliverable2/interaction5/item-collection is typed
// into the browser terminal as a partition command, and a screenshot of the
// result is attached to the report. G is the Global Item Set 1 to 5.
//
// Not reachable from a client: P2 (a Global Item Set with a duplicate, because
// the client builds it from a size). The engine tests cover it.
import { defineEvidence, oneRun } from "./evidence.js";

const G = "--global 5";
const FA = "final-answer-set";
const part = (subsets, extra = "") =>
  `${G} --subsets ${subsets} ${extra}`.trim();
const NO_PARTITION = "Remaining Item Set";

/** @type {Record<string, import("./evidence.js").EvidenceCase[]>} */
const CASES = {
  results: [
    oneRun("T1", "the smallest subset has 1 item", part(`${FA}:3`), [
      "Subset final-answer-set: 3",
    ]),
    oneRun(
      "T2",
      "the largest subset has global size - 1 items",
      part(`${FA}:1,2,3,4`),
      ["Subset final-answer-set: 1 2 3 4", "Remaining Item Set: 5"],
    ),
    oneRun(
      "T3",
      "a Player Set is owned by its position",
      part("player-set@1:2,5"),
      ["Subset player-set@1: 2 5"],
    ),
    oneRun(
      "T4",
      "the sizes add up with the remaining items",
      part(`${FA}:1/player-set@1:2/player-set@2:3`),
      ["Remaining Item Set: 4 5"],
    ),
    oneRun(
      "T5",
      "the remaining set is empty when all items are dealt",
      part(`${FA}:1/player-set@1:2,3/player-set@2:4,5`),
      ["Remaining Item Set: (none)"],
    ),
    oneRun("T6", "the order of the items does not matter", part(`${FA}:5,1`), [
      "Remaining Item Set: 2 3 4",
    ]),
    oneRun(
      "T7",
      "a new kind of subset follows the same rules",
      part(`bonus:2/${FA}:1`),
      ["Subset bonus: 2", "Remaining Item Set: 3 4 5"],
    ),
    oneRun(
      "T8",
      "the Global Item Set and the subsets are unchanged",
      part(`${FA}:1`),
      ["Global Item Set: 1 2 3 4 5", "Subset final-answer-set: 1"],
    ),
    oneRun(
      "T9",
      "findSubset finds the Final Answer Set",
      part(`${FA}:1/player-set@1:2/player-set@2:3`, `--find ${FA}`),
      ["Found subset final-answer-set: 1"],
    ),
    oneRun(
      "T10",
      "findSubset finds a Player Set by position",
      part(`${FA}:1/player-set@1:2/player-set@2:3`, "--find player-set@2"),
      ["Found subset player-set@2: 3"],
    ),
    oneRun(
      "T11",
      "findSubset finds none when the kind is missing",
      part("player-set@1:2", `--find ${FA}`),
      ["Found: none"],
    ),
  ],
  "invalid input": [
    oneRun(
      "I1",
      "an empty subset",
      part(`${FA}:[]`),
      ["Invalid subset: subset must not be empty"],
      NO_PARTITION,
    ),
    oneRun(
      "I2",
      "a duplicate item",
      part(`${FA}:1,1`),
      ["Invalid subset: duplicate item"],
      NO_PARTITION,
    ),
    oneRun(
      "I3",
      "an item outside the Global Item Set",
      part(`${FA}:6`),
      ["Invalid subset: item is not in the global set"],
      NO_PARTITION,
    ),
    oneRun(
      "I4",
      "a subset as large as the Global Item Set",
      part(`${FA}:1,2,3,4,5`),
      ["Invalid subset: subset must be smaller than the global set"],
      NO_PARTITION,
    ),
    oneRun(
      "I5",
      "a Player Set without an owner",
      part("player-set:1"),
      ["Invalid subset: a player set needs an owner position"],
      NO_PARTITION,
    ),
    oneRun(
      "I6",
      "a Player Set with owner 0",
      part("player-set@0:1"),
      ["Invalid subset: a player set needs an owner position"],
      NO_PARTITION,
    ),
    oneRun(
      "I7",
      "an owner on a Final Answer Set",
      part(`${FA}@1:1`),
      ["Invalid subset: only a player set has an owner"],
      NO_PARTITION,
    ),
    oneRun(
      "I8",
      "a remaining set created by hand",
      part("remaining:1"),
      ["Invalid subset: the remaining set is computed, not created"],
      NO_PARTITION,
    ),
    oneRun(
      "I9",
      "a partition without subsets",
      part("none"),
      ["Invalid partition: a partition needs at least one subset"],
      NO_PARTITION,
    ),
    oneRun(
      "I10",
      "a Final Answer Set and a Player Set share an item",
      part(`${FA}:1,2/player-set@1:2,3`),
      ["Invalid partition: subsets share an item"],
      NO_PARTITION,
    ),
    oneRun(
      "I11",
      "two Player Sets share an item",
      part("player-set@1:1/player-set@2:1"),
      ["Invalid partition: subsets share an item"],
      NO_PARTITION,
    ),
    oneRun(
      "I12",
      "two Final Answer Sets",
      part(`${FA}:1/${FA}:2`),
      ["Invalid partition: only one final answer set"],
      NO_PARTITION,
    ),
    oneRun(
      "I13",
      "two subsets for one player",
      part("player-set@1:1/player-set@1:2"),
      ["Invalid partition: only one subset per player"],
      NO_PARTITION,
    ),
    oneRun(
      "I14",
      "a subset built by hand with an outside item",
      part(`${FA}:9`, "--raw"),
      ["Invalid partition: item is not in the global set"],
      NO_PARTITION,
    ),
  ],
  "precondition failures": [
    oneRun(
      "P1",
      "a Global Item Set of 1 item",
      `--global 1 --subsets ${FA}:1`,
      ["Precondition failed: global set must have at least 2 items"],
    ),
  ],
};

defineEvidence("item-collection", "partition", CASES);
