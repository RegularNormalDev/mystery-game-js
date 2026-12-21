import assert from "node:assert/strict";
import { describe, test } from "node:test";

import { MATCH_SCREEN } from "../../../src/match/match-screen.js";
import { runFlowScreen } from "../../../src/shared/menu/flow-screen.js";
import { FakeKeyTerminal } from "../../support/fake-key-terminal.js";
import { makeContext } from "../../support/menu-session.js";

describe("MATCH_SCREEN", () => {
  test("plays a match from the menu", async () => {
    const terminal = new FakeKeyTerminal(["enter", "escape"], []);
    await runFlowScreen(terminal, MATCH_SCREEN, { makeContext });
    assert.ok(terminal.lines.includes("No move: the match stopped."));
    assert.ok(
      terminal.lines.some((line) =>
        line.startsWith("Repeat: mystery play-match --global 10"),
      ),
    );
  });
});
