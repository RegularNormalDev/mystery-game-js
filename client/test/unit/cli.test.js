import assert from "node:assert/strict";
import { describe, test } from "node:test";

import { runOnce, runShell } from "../../src/cli.js";
import { FakeTerminal } from "../support/fake-terminal.js";

const ignoreDebug = () => {};

describe("runShell", () => {
  test("exit, quit and the end of input leave the program", async () => {
    assert.equal(
      await runShell(new FakeTerminal(["exit"]), ignoreDebug),
      "exit",
    );
    assert.equal(
      await runShell(new FakeTerminal(["quit"]), ignoreDebug),
      "exit",
    );
    assert.equal(await runShell(new FakeTerminal([]), ignoreDebug), "exit");
  });

  test("back returns to the menu only when opened from it", async () => {
    const fromMenu = new FakeTerminal(["back"]);
    assert.equal(
      await runShell(fromMenu, ignoreDebug, { fromMenu: true }),
      "back",
    );
    const alone = new FakeTerminal(["back", "exit"]);
    assert.equal(await runShell(alone, ignoreDebug), "exit");
    assert.ok(
      alone.lines.some((line) =>
        line.startsWith('Error: unknown command "back"'),
      ),
    );
  });

  test("exit still leaves the program when opened from the menu", async () => {
    const terminal = new FakeTerminal(["exit"]);
    assert.equal(
      await runShell(terminal, ignoreDebug, { fromMenu: true }),
      "exit",
    );
  });

  test("runs commands until exit", async () => {
    const terminal = new FakeTerminal([
      "scenario --global 5 --final-answer-set 5",
      "",
      "exit",
      "help",
    ]);
    await runShell(terminal, ignoreDebug);
    assert.ok(
      terminal.lines.includes(
        "Reason: subset must be smaller than the global item set",
      ),
    );
    assert.equal(terminal.prompts.filter((p) => p === "mystery> ").length, 3);
  });

  test("a bad command prints the error and keeps the shell open", async () => {
    const terminal = new FakeTerminal(["jump", "scenario --players two"]);
    await runShell(terminal, ignoreDebug);
    assert.ok(
      terminal.lines.includes(
        'Error: unknown command "jump": type help for the commands',
      ),
    );
    assert.ok(
      terminal.lines.includes(
        'Error: expected a whole number for --players, got "two"',
      ),
    );
  });

  test("play inside the shell reads its answer from the same input", async () => {
    const terminal = new FakeTerminal([
      "play-final-answer --players 2 --seed 1",
      "1 2 3",
      "exit",
    ]);
    await runShell(terminal, ignoreDebug);
    assert.ok(terminal.lines.some((line) => line.startsWith("Winner: player")));
  });
});

describe("runOnce", () => {
  test("returns 0 after a command", async () => {
    const terminal = new FakeTerminal();
    const errors = [];
    const code = await runOnce(["help"], terminal, (line) => errors.push(line));
    assert.equal(code, 0);
    assert.deepEqual(errors, []);
  });

  test("returns 2 and writes the error for a usage error", async () => {
    const terminal = new FakeTerminal();
    const errors = [];
    const code = await runOnce(
      ["scenario", "--answer", "lucky"],
      terminal,
      (line) => errors.push(line),
    );
    assert.equal(code, 2);
    assert.match(errors.join(""), /unknown answer "lucky"/);
  });
});
