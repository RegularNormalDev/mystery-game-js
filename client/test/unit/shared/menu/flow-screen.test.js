import assert from "node:assert/strict";
import { describe, test } from "node:test";

import {
  GLOBAL_FIELD,
  PLAYERS_FIELD,
  SEED_FIELD,
  formatRepeatCommand,
  runFlowScreen,
} from "../../../../src/shared/menu/flow-screen.js";
import { BACK, EXIT } from "../../../../src/shared/menu/menu-widget.js";
import { createRandomSource } from "../../../../src/shared/random-source.js";
import { FakeKeyTerminal } from "../../../support/fake-key-terminal.js";

/** @returns {{ flow: object, played: object[], session: object }} */
function setUp() {
  const played = [];
  const flow = {
    command: "play-demo",
    title: "Play demo",
    fields: [GLOBAL_FIELD, PLAYERS_FIELD, SEED_FIELD],
    play: (options) => played.push(options),
  };
  const session = {
    makeContext: (seed, terminal) => ({
      terminal,
      randomInteger: createRandomSource(seed),
      debugLog: () => {},
    }),
  };
  return { flow, played, session };
}

describe("runFlowScreen", () => {
  test("Play uses the default settings and draws a seed", async () => {
    const { flow, played, session } = setUp();
    const terminal = new FakeKeyTerminal(["enter", "escape"]);
    assert.equal(await runFlowScreen(terminal, flow, session), BACK);
    assert.equal(played.length, 1);
    assert.equal(played[0].global, 10);
    assert.equal(played[0].players, 4);
    assert.equal(Number.isInteger(played[0].seed), true);
  });

  test("every Back item names where it goes", async () => {
    const { flow, session } = setUp();
    const terminal = new FakeKeyTerminal(["down", "enter", "escape", "escape"]);
    await runFlowScreen(terminal, flow, session);
    const screens = terminal.frames.map((frame) => frame.join("\n"));
    assert.ok(screens.some((screen) => screen.includes("  Back to main menu")));
    assert.ok(screens.some((screen) => screen.includes("  Back to Play demo")));
  });

  test("shows the settings under the title", async () => {
    const { flow, session } = setUp();
    const terminal = new FakeKeyTerminal(["escape"]);
    await runFlowScreen(terminal, flow, session);
    assert.deepEqual(terminal.frames[0].slice(0, 2), [
      "Play demo",
      "Global Item Set 10 · Players 4 · Seed random",
    ]);
  });

  test("changed settings are used, and kept for the next round", async () => {
    const { flow, played, session } = setUp();
    const keys = [
      "down",
      "enter", // Settings
      "right",
      "down",
      "left", // Global 11, Players 3
      "down",
      "7", // Seed 7
      "down",
      "enter", // Play with these settings
      "enter", // Play again from the flow menu
      "escape",
    ];
    await runFlowScreen(new FakeKeyTerminal(keys), flow, session);
    assert.deepEqual(
      played.map(({ global, players, seed }) => [global, players, seed]),
      [
        [11, 3, 7],
        [11, 3, 7],
      ],
    );
  });

  test("prints the command that repeats the round", async () => {
    const { flow, session } = setUp();
    const keys = [
      "down",
      "enter",
      "down",
      "down",
      "7",
      "escape",
      "enter",
      "escape",
    ];
    const terminal = new FakeKeyTerminal(keys);
    await runFlowScreen(terminal, flow, session);
    assert.ok(
      terminal.lines.includes(
        "Repeat: mystery play-demo --global 10 --players 4 --seed 7",
      ),
    );
  });

  test("an invalid size still reaches the play function", async () => {
    const { flow, played, session } = setUp();
    const keys = [
      "down",
      "enter",
      "down",
      "1",
      "down",
      "down",
      "enter",
      "escape",
    ];
    await runFlowScreen(new FakeKeyTerminal(keys), flow, session);
    assert.equal(played[0].players, 1);
  });

  test("Ctrl+C exits from any screen", async () => {
    const { flow, session } = setUp();
    assert.equal(
      await runFlowScreen(new FakeKeyTerminal(["interrupt"]), flow, session),
      EXIT,
    );
    const inSettings = new FakeKeyTerminal(["down", "enter", "interrupt"]);
    assert.equal(await runFlowScreen(inSettings, flow, session), EXIT);
  });
});

describe("formatRepeatCommand", () => {
  test("names the command and each option", () => {
    assert.equal(
      formatRepeatCommand("play-final-answer", ["global", "seed"], {
        global: 10,
        seed: 3,
      }),
      "mystery play-final-answer --global 10 --seed 3",
    );
  });
});
