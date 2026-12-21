import assert from "node:assert/strict";
import { describe, test } from "node:test";

import { createKeyParser } from "../../../../src/shared/terminal/key-reader.js";

describe("createKeyParser", () => {
  test("reads the arrow keys", () => {
    const parser = createKeyParser();
    assert.deepEqual(parser.feed("\u001b[A\u001b[B\u001b[C\u001b[D"), [
      "up",
      "down",
      "right",
      "left",
    ]);
  });

  test("reads the application mode arrows too", () => {
    assert.deepEqual(createKeyParser().feed("\u001bOA\u001bOD"), [
      "up",
      "left",
    ]);
  });

  test("reads enter, backspace and Ctrl+C", () => {
    const parser = createKeyParser();
    assert.deepEqual(parser.feed("\r\n\u007f\b\u0003"), [
      "enter",
      "enter",
      "backspace",
      "backspace",
      "interrupt",
    ]);
  });

  test("reads printable characters as themselves", () => {
    assert.deepEqual(createKeyParser().feed("a7 "), ["a", "7", " "]);
  });

  test("waits for the rest of a sequence split across chunks", () => {
    const parser = createKeyParser();
    assert.deepEqual(parser.feed("\u001b"), []);
    assert.deepEqual(parser.feed("["), []);
    assert.deepEqual(parser.feed("B7"), ["down", "7"]);
  });

  test("flush turns a lone Escape into the escape key", () => {
    const parser = createKeyParser();
    parser.feed("\u001b");
    assert.deepEqual(parser.flush(), ["escape"]);
    assert.deepEqual(parser.flush(), []);
  });

  test("flush drops an unfinished sequence that is not a lone Escape", () => {
    const parser = createKeyParser();
    parser.feed("\u001b[");
    assert.deepEqual(parser.flush(), []);
  });

  test("ignores unknown control bytes and keeps reading", () => {
    assert.deepEqual(createKeyParser().feed("\u0001xq"), ["x", "q"]);
  });

  test("an Escape followed at once by another key is still an Escape", () => {
    assert.deepEqual(createKeyParser().feed("\u001b\r"), ["escape", "enter"]);
    assert.deepEqual(createKeyParser().feed("\u001bx"), ["escape", "x"]);
  });

  test("ignores other escape sequences, such as Delete and Ctrl+arrows", () => {
    assert.deepEqual(createKeyParser().feed("\u001b[3~\u001b[1;5C7"), ["7"]);
  });

  test("tells whether a sequence is still waiting", () => {
    const parser = createKeyParser();
    parser.feed("\u001b");
    assert.equal(parser.isWaiting(), true);
    parser.flush();
    assert.equal(parser.isWaiting(), false);
  });
});
