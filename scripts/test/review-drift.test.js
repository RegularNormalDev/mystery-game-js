import assert from "node:assert/strict";
import { describe, test } from "node:test";

import { compareNames } from "../review-evidence/drift.js";
import {
  findDeclarations,
  parseIndexExports,
} from "../review-evidence/engine-names.js";
import { parseSpecNames } from "../review-evidence/spec-names.js";

const FENCE = "```";

describe("parseSpecNames", () => {
  const markdown = [
    "function outside(x) is prose, not code",
    FENCE,
    "record Partition = { a, b }",
    "function createSubset(g, k):",
    "    return x",
    "  function nested(x):",
    "function createSubset(g, k):",
    FENCE,
    "record AfterFence = {}",
  ].join("\n");

  test("reads the records and functions written inside code fences, once each", () => {
    assert.deepEqual(parseSpecNames(markdown), [
      { name: "Partition", kind: "record" },
      { name: "createSubset", kind: "function" },
      { name: "nested", kind: "function" },
    ]);
  });
});

describe("parseIndexExports", () => {
  const source = [
    "// export { commented } from './x.js';",
    "export {",
    "  FinalAnswerVerdict,",
    "  evaluateFinalAnswer, // trailing note",
    '} from "./final-answer.js";',
    'export { original as renamed } from "./y.js";',
    "export const direct = 1;",
    "export function fn() {}",
  ].join("\n");

  test("lists the names the package exports, using the alias when there is one", () => {
    assert.deepEqual(parseIndexExports(source), [
      "FinalAnswerVerdict",
      "evaluateFinalAnswer",
      "renamed",
      "direct",
      "fn",
    ]);
  });
});

describe("findDeclarations", () => {
  test("finds functions, classes and constants, and nothing that is only mentioned", () => {
    const source = [
      "export function f() {}",
      "function* gen() {}",
      "const g = 1;",
      "export class H extends Error {}",
      "export const I = Object.freeze({});",
      "// function commented() {}",
      "call(mentioned);",
    ].join("\n");
    assert.deepEqual([...findDeclarations(source)].sort(), [
      "H",
      "I",
      "f",
      "g",
      "gen",
    ]);
  });
});

describe("compareNames", () => {
  const specNames = [
    { name: "createSubset", kind: "function", from: "item-collection" },
    { name: "helper", kind: "function", from: "item-collection" },
    { name: "Partition", kind: "record", from: "item-collection" },
    { name: "Show", kind: "vocabulary", from: "vocabulary" },
    { name: "gone", kind: "function", from: "turn-flow" },
    { name: "onlyMentioned", kind: "function", from: "turn-flow" },
    { name: "createSubset", kind: "vocabulary", from: "vocabulary" },
  ];
  const sources = [
    {
      path: "engine/src/a.js",
      text: [
        "export function createSubset() {}",
        "// Partition record, and onlyMentioned too",
        "const ResponseType = { Show: 'Show' };",
        "function helper() {}",
      ].join("\n"),
    },
  ];
  const result = compareNames({
    specNames,
    indexExports: ["createSubset", "extraApi", "evaluateFinalAnswer"],
    sources,
    openPoints: ["evaluateFinalAnswer"],
  });
  const status = (name) =>
    result.names.find((item) => item.name === name).status;

  test("says whether each spec name is exported, declared inside, only mentioned, or absent", () => {
    assert.equal(status("createSubset"), "exported");
    assert.equal(status("helper"), "declared");
    assert.equal(status("Partition"), "mentioned");
    assert.equal(status("Show"), "mentioned");
    assert.equal(status("gone"), "absent");
  });

  test("merges a name the spec and the vocabulary both give, keeping every kind and source", () => {
    const merged = result.names.filter(({ name }) => name === "createSubset");
    assert.equal(merged.length, 1);
    assert.deepEqual(merged[0].kinds, ["function", "vocabulary"]);
    assert.deepEqual(merged[0].from, ["item-collection", "vocabulary"]);
  });

  test("lists public exports that the prototype never names, marking known open points", () => {
    assert.deepEqual(result.publicNotInSpec, [
      { name: "extraApi", openPoint: false },
      { name: "evaluateFinalAnswer", openPoint: true },
    ]);
  });

  test("needs attention: a function the engine never declares, and a name it never mentions", () => {
    assert.deepEqual(result.attention, [
      { name: "gone", reason: "absent from the engine" },
      { name: "onlyMentioned", reason: "a function the engine never declares" },
    ]);
  });
});
