import assert from "node:assert/strict";
import { describe, test } from "node:test";

import { FINAL_ANSWER_SCREEN } from "../../../src/final-answer/final-answer-screen.js";
import { runFlowScreen } from "../../../src/shared/menu/flow-screen.js";
import { FakeKeyTerminal } from "../../support/fake-key-terminal.js";
import { makeContext } from "../../support/menu-session.js";

describe("FINAL_ANSWER_SCREEN", () => {
  test("offers the settings of the final answer flow", () => {
    assert.deepEqual(
      FINAL_ANSWER_SCREEN.fields.map(({ name }) => name),
      ["global", "final-answer-set", "players", "seed", "debug"],
    );
  });

  test("plays a whole match from the menu", async () => {
    const terminal = new FakeKeyTerminal(["enter", "escape"], ["4 5 6"]);
    await runFlowScreen(terminal, FINAL_ANSWER_SCREEN, { makeContext });
    assert.ok(terminal.lines.some((line) => /^Winner: player \d$/.test(line)));
    assert.ok(
      terminal.lines.some((line) =>
        line.startsWith(
          "Repeat: mystery play-final-answer --global 10 --final-answer-set 3 --players 4 --seed ",
        ),
      ),
    );
  });

  test("an invalid size shows the engine's reason", async () => {
    const keys = [
      "down",
      "enter",
      "down",
      "down",
      "1",
      "down",
      "down",
      "down",
      "enter",
      "escape",
    ];
    const terminal = new FakeKeyTerminal(keys);
    await runFlowScreen(terminal, FINAL_ANSWER_SCREEN, { makeContext });
    assert.ok(
      terminal.lines.includes("Cannot play: at least 2 players are needed"),
    );
  });
});
