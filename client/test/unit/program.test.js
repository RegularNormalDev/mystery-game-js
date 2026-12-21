import assert from "node:assert/strict";
import { PassThrough } from "node:stream";
import { describe, test } from "node:test";

import { runProgram } from "../../src/cli.js";

/**
 * @param {string[]} words
 * @param {string} typed Everything typed, ended by the end of input.
 * @param {boolean} [isTTY]
 * @returns {Promise<{ code: number, out: string, err: string }>}
 */
async function run(words, typed, isTTY = false) {
  const input = new PassThrough();
  input.isTTY = isTTY;
  input.setRawMode = () => {};
  const output = new PassThrough();
  let out = "";
  let err = "";
  output.on("data", (chunk) => (out += chunk));
  input.end(typed);
  const code = await runProgram(words, {
    input,
    output,
    writeError: (line) => (err += line),
  });
  return { code, out, err };
}

const DOWN = "\u001b[B";
const CTRL_C = "\u0003";

describe("runProgram", () => {
  test("no arguments on a pipe is the typed shell", async () => {
    const { code, out } = await run([], "help\nexit\n");
    assert.equal(code, 0);
    assert.match(out, /mystery> /);
    assert.match(out, /Commands:/);
  });

  test("no arguments at a terminal opens the menu", async () => {
    const { code, out } = await run([], CTRL_C, true);
    assert.equal(code, 0);
    assert.match(out, /Mystery game client/);
    assert.match(out, /> Play final answer/);
  });

  test("menu opens the menu even on a pipe", async () => {
    const { out } = await run(["menu"], DOWN + "\u0003");
    assert.match(out, /> Play guessing response/);
  });

  test("the menu plays a round with arrows and Enter", async () => {
    const keys = ["\r", "\r", "4 5 6\r", "\u001b", "\u001b"].join("");
    const { out } = await run(["menu"], keys);
    assert.match(out, /Global Item Set: 1 2 3 4 5 6 7 8 9 10/);
    assert.match(out, /Repeat: mystery play-final-answer/);
  });

  test("back in the menu's command line returns to the menu", async () => {
    const keys = [
      DOWN,
      DOWN,
      DOWN,
      DOWN,
      "\r",
      "help\r",
      "back\r",
      CTRL_C,
    ].join("");
    const { code, out } = await run(["menu"], keys);
    assert.equal(code, 0);
    assert.match(
      out,
      /Command line\. Type help for the commands, back for the menu, exit to leave\./,
    );
    assert.match(out, /back +Back to the menu/);
    assert.ok(
      out.lastIndexOf("What do you want to try?") > out.indexOf("Commands:"),
    );
  });

  test("exit in the menu's command line leaves the program", async () => {
    const keys = [DOWN, DOWN, DOWN, DOWN, "\r", "exit\r"].join("");
    const { code, out } = await run(["menu"], keys);
    assert.equal(code, 0);
    const banner = out.indexOf("Command line. Type help");
    assert.ok(banner > 0);
    assert.equal(out.indexOf("What do you want to try?", banner), -1);
  });

  test("shell --keys reads typed lines through the key reader", async () => {
    const { out } = await run(["shell", "--keys"], "help\rexit\r");
    assert.match(out, /mystery> help/);
    assert.match(out, /Commands:/);
  });

  test("one command runs once and gives its exit code", async () => {
    const ok = await run(["scenario", "--seed", "3"], "");
    assert.equal(ok.code, 0);
    const bad = await run(["scenario", "--players", "two"], "");
    assert.equal(bad.code, 2);
    assert.match(bad.err, /expected a whole number/);
  });
});
