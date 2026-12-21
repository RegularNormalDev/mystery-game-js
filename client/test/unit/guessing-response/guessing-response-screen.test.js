import assert from "node:assert/strict";
import { describe, test } from "node:test";

import { GUESSING_RESPONSE_SCREEN } from "../../../src/guessing-response/guessing-response-screen.js";
import { runFlowScreen } from "../../../src/shared/menu/flow-screen.js";
import { FakeKeyTerminal } from "../../support/fake-key-terminal.js";
import { makeContext } from "../../support/menu-session.js";

describe("GUESSING_RESPONSE_SCREEN", () => {
  test("offers the settings of the guessing response flow", () => {
    assert.deepEqual(
      GUESSING_RESPONSE_SCREEN.fields.map(({ name }) => name),
      ["global", "players", "final-answer-set", "player-set", "seed", "debug"],
    );
  });

  test("plays a round from the menu with a seed", async () => {
    const keys = [
      "down",
      "enter",
      "down",
      "down",
      "down",
      "down",
      "7",
      "down",
      "down",
      "enter",
      "escape",
    ];
    const terminal = new FakeKeyTerminal(keys, ["skip", "1"]);
    await runFlowScreen(terminal, GUESSING_RESPONSE_SCREEN, { makeContext });
    assert.ok(terminal.lines.some((line) => line.startsWith("Shown: ")));
    assert.ok(
      terminal.lines.includes(
        "Repeat: mystery play-guessing-response --global 10 --players 4 --final-answer-set 3 --player-set 1 --seed 7",
      ),
    );
  });
});
