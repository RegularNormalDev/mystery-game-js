import assert from "node:assert/strict";
import { describe, test } from "node:test";

import {
  parseCommandLine,
  splitLine,
} from "../../../../src/shared/command-line/arguments.js";

describe("parseCommandLine", () => {
  test("reads the command and its options", () => {
    const parsed = parseCommandLine([
      "scenario",
      "--global",
      "5",
      "--answer",
      "incorrect",
      "--seed",
      "9",
    ]);
    assert.equal(parsed.command, "scenario");
    assert.equal(parsed.options.global, 5);
    assert.equal(parsed.options.answer, "incorrect");
    assert.equal(parsed.options.seed, 9);
  });

  test("--keys is a flag like --debug", () => {
    assert.equal(parseCommandLine(["shell", "--keys"]).options.keys, true);
    assert.equal(parseCommandLine(["shell"]).options.keys, false);
  });

  test("uses defaults for options left out", () => {
    const { options } = parseCommandLine(["play"]);
    assert.deepEqual(options, {
      global: 10,
      "final-answer-set": 3,
      players: 4,
      "player-set": 1,
      flow: "final-answer",
      answer: "correct",
      response: "valid",
      responder: 1,
      subsets: "",
      find: "",
      seed: undefined,
      debug: false,
      keys: false,
      raw: false,
      skip: false,
      show: undefined,
      correct: undefined,
      finalAnswer: undefined,
      held: undefined,
      others: undefined,
      guessed: undefined,
      items: undefined,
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

describe("parseCommandLine for responder and items", () => {
  test("--responder is a whole number, and never a list, not even for scale", () => {
    assert.equal(
      parseCommandLine(["respond", "--responder", "2"]).options.responder,
      2,
    );
    assert.equal(
      parseCommandLine(["scale", "--responder", "2"]).options.responder,
      2,
    );
    assert.throws(
      () => parseCommandLine(["respond", "--responder", "x"]),
      /whole number/,
    );
  });

  test("--items is an item list, so the Global Item Set can hold what the client would never build", () => {
    assert.deepEqual(
      parseCommandLine(["partition", "--items", "1,1,2"]).options.items,
      [1, 1, 2],
    );
    assert.equal(parseCommandLine(["partition"]).options.items, undefined);
  });
});

describe("parseCommandLine for respond", () => {
  test("reads the item lists and the response to check", () => {
    const { options } = parseCommandLine([
      "respond",
      "--held",
      "3,4,5",
      "--others",
      "6",
      "--guessed",
      "[]",
      "--show",
      "4",
    ]);
    assert.deepEqual(options.held, [3, 4, 5]);
    assert.deepEqual(options.others, [6]);
    assert.deepEqual(options.guessed, []);
    assert.equal(options.show, 4);
    assert.equal(options.skip, false);
    assert.equal(parseCommandLine(["respond", "--skip"]).options.skip, true);
  });
});

describe("parseCommandLine for judge", () => {
  test("reads the Final Answer Set and the final answer as item lists", () => {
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
