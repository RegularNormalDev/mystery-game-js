import assert from "node:assert/strict";
import { describe, test } from "node:test";

import { parseCommandLine, splitLine } from "../../src/arguments.js";

describe("parseCommandLine", () => {
  test("reads the command and its options", () => {
    const parsed = parseCommandLine([
      "scenario",
      "--global",
      "5",
      "--answer",
      "wrong",
      "--seed",
      "9",
    ]);
    assert.equal(parsed.command, "scenario");
    assert.equal(parsed.options.global, 5);
    assert.equal(parsed.options.answer, "wrong");
    assert.equal(parsed.options.seed, 9);
  });

  test("uses defaults for options left out", () => {
    const { options } = parseCommandLine(["play"]);
    assert.deepEqual(options, {
      global: 10,
      subset: 3,
      players: 4,
      answer: "correct",
      seed: undefined,
      debug: false,
      correct: undefined,
      finalAnswer: undefined,
    });
  });

  test("keeps zero and negative sizes so the engine can reject them", () => {
    assert.equal(
      parseCommandLine(["scenario", "--global", "0"]).options.global,
      0,
    );
  });

  test("reads comma lists for scale", () => {
    const { options } = parseCommandLine(["scale", "--global", "2,5,10"]);
    assert.deepEqual(options.global, [2, 5, 10]);
    assert.deepEqual(options.players, [4]);
  });

  test("no command means the interactive shell", () => {
    assert.equal(parseCommandLine([]).command, "shell");
  });

  test("a value that is not a whole number is a usage error", () => {
    assert.throws(() => parseCommandLine(["scenario", "--players", "two"]), {
      message: 'expected a whole number for --players, got "two"',
    });
  });

  test("an unknown option is a usage error", () => {
    assert.throws(() => parseCommandLine(["scenario", "--colour", "red"]), {
      message: 'unknown option "--colour"',
    });
  });
});

describe("splitLine", () => {
  test("splits on spaces and commas", () => {
    assert.deepEqual(splitLine("  scale --global 2,5  --seed 3 "), [
      "scale",
      "--global",
      "2,5",
      "--seed",
      "3",
    ]);
  });
});

describe("parseCommandLine for judge", () => {
  test("reads the correct collection and the final answer as item lists", () => {
    const { options } = parseCommandLine([
      "judge",
      "--correct",
      "1,3,9",
      "--final-answer",
      "9,1,3",
    ]);
    assert.deepEqual(options.correct, [1, 3, 9]);
    assert.deepEqual(options.finalAnswer, [9, 1, 3]);
  });

  test("[] is the empty list, so the engine can reject it", () => {
    const { options } = parseCommandLine(["judge", "--final-answer", "[]"]);
    assert.deepEqual(options.finalAnswer, []);
  });

  test("an item that is not a whole number is a usage error", () => {
    assert.throws(() => parseCommandLine(["judge", "--correct", "1,x"]), {
      message: 'expected a whole number for --correct, got "x"',
    });
  });
});
