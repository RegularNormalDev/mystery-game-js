import assert from "node:assert/strict";
import { describe, test } from "node:test";

import { runCommand } from "../../src/commands.js";
import { FakeTerminal } from "./fake-terminal.js";

/**
 * @param {number[] | undefined} correct
 * @param {number[] | undefined} finalAnswer
 */
async function judge(correct, finalAnswer) {
  const terminal = new FakeTerminal();
  const exitCode = await runCommand(
    { command: "judge", options: { correct, finalAnswer } },
    { terminal, randomInteger: () => 0, debugLog: () => {} },
  );
  return { lines: terminal.lines, exitCode };
}

describe("judge", () => {
  test("a correct answer in any order shows Correct and Won", async () => {
    const { lines, exitCode } = await judge([1, 3, 9], [9, 1, 3]);
    assert.deepEqual(lines, [
      "Correct collection: 1 3 9",
      "Final answer: 9 1 3",
      "Verdict: Correct",
      "Outcome: Won",
    ]);
    assert.equal(exitCode, undefined);
  });

  test("a wrong answer shows Incorrect and Lost", async () => {
    const { lines } = await judge([1, 3, 9], [1, 3, 8]);
    assert.ok(lines.includes("Verdict: Incorrect"));
    assert.ok(lines.includes("Outcome: Lost"));
  });

  test("an invalid answer shows the engine's reason and no verdict", async () => {
    const { lines } = await judge([1, 3, 9], []);
    assert.ok(lines.includes("Invalid answer: empty answer"));
    assert.ok(!lines.some((line) => /^(Verdict|Outcome):/.test(line)));
  });

  test("a broken correct collection is a precondition failure, exit code 1", async () => {
    const { lines, exitCode } = await judge([1, 1, 3], [1, 3, 9]);
    assert.match(
      lines.at(-1),
      /^Precondition failed: the correct collection must not contain duplicates/,
    );
    assert.equal(exitCode, 1);
  });

  test("both lists are required", async () => {
    await assert.rejects(judge([1], undefined), {
      message: "judge needs --correct and --final-answer",
    });
  });
});
