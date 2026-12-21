import assert from "node:assert/strict";
import { describe, test } from "node:test";

import { GUESS_SCREEN } from "../../../src/guess/guess-screen.js";
import { FINAL_ANSWER_SCREEN } from "../../../src/final-answer/final-answer-screen.js";
import { GUESSING_RESPONSE_SCREEN } from "../../../src/guessing-response/guessing-response-screen.js";
import { runFlowScreen } from "../../../src/shared/menu/flow-screen.js";
import { FakeKeyTerminal } from "../../support/fake-key-terminal.js";
import { makeContext } from "../../support/menu-session.js";

const screens = [FINAL_ANSWER_SCREEN, GUESSING_RESPONSE_SCREEN, GUESS_SCREEN];

/** Opens Settings, goes to the last field (up past the actions) and presses keys. */
async function playWithDebug(screen, ...keys) {
  const toDebug = Array(screen.fields.length - 1).fill("down");
  const terminal = new FakeKeyTerminal(
    ["down", "enter", ...toDebug, ...keys, "down", "enter", "escape"],
    [],
  );
  const asked = [];
  const session = {
    makeContext: (seed, shown, debug) => {
      asked.push(debug);
      return makeContext(seed, shown);
    },
  };
  await runFlowScreen(terminal, screen, session);
  const repeat = terminal.lines.find((line) => line.startsWith("Repeat: "));
  return { asked, repeat, frames: terminal.frames.flat() };
}

describe("the debug setting", () => {
  test("every flow has it last, off by default", () => {
    for (const screen of screens) {
      assert.equal(screen.fields.at(-1).name, "debug");
    }
  });

  test("off, the round runs and repeats without debug", async () => {
    for (const screen of screens) {
      const { asked, repeat, frames } = await playWithDebug(screen);
      assert.deepEqual(asked, [false]);
      assert.doesNotMatch(repeat, /--debug/);
      assert.ok(frames.some((line) => /Debug\s+< off >/.test(line)));
    }
  });

  test("Left or Right turns it on, and the repeat command has it", async () => {
    for (const key of ["left", "right"]) {
      const { asked, repeat, frames } = await playWithDebug(GUESS_SCREEN, key);
      assert.deepEqual(asked, [true]);
      assert.match(repeat, /--seed \d+ --debug$/);
      assert.ok(frames.some((line) => /Debug\s+< on >/.test(line)));
    }
  });

  test("a second press turns it off, and digits do nothing", async () => {
    const keys = ["right", "right", "1"];
    const { asked } = await playWithDebug(GUESS_SCREEN, ...keys);
    assert.deepEqual(asked, [false]);
  });
});
