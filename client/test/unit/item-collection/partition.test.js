import assert from "node:assert/strict";
import { describe, test } from "node:test";

import { parseCommandLine } from "../../../src/shared/command-line/arguments.js";
import { runCommand } from "../../../src/commands.js";
import { FakeTerminal } from "../../support/fake-terminal.js";

/**
 * @param {string} line The arguments of partition, as typed.
 * @returns {Promise<{ lines: string[], exitCode: number | void }>}
 */
async function partition(line) {
  const terminal = new FakeTerminal();
  const exitCode = await runCommand(
    parseCommandLine(["partition", ...line.split(" ").filter(Boolean)]),
    { terminal, randomInteger: () => 0, debugLog: () => {} },
  );
  return { lines: terminal.lines, exitCode };
}

describe("partition", () => {
  test("prints the subsets and the remaining items", async () => {
    const { lines, exitCode } = await partition(
      "--global 5 --subsets final-answer-set:1/player-set@1:2",
    );
    assert.deepEqual(lines, [
      "Global Item Set: 1 2 3 4 5",
      "Subset final-answer-set: 1",
      "Subset player-set@1: 2",
      "Remaining Item Set: 3 4 5",
    ]);
    assert.equal(exitCode, undefined);
  });

  test("--find looks a subset up, and says none when it is missing", async () => {
    const found = await partition(
      "--global 5 --subsets player-set@2:3 --find player-set@2",
    );
    assert.equal(found.lines.at(-1), "Found subset player-set@2: 3");
    const missing = await partition(
      "--global 5 --subsets player-set@2:3 --find final-answer-set",
    );
    assert.equal(missing.lines.at(-1), "Found: none");
  });

  test("a subset the engine refuses stops before the partition", async () => {
    const { lines } = await partition(
      "--global 5 --subsets final-answer-set:[]",
    );
    assert.equal(lines.at(-1), "Invalid subset: subset must not be empty");
  });

  test("a subset written with nothing after the colon is empty, not item 0", async () => {
    const { lines } = await partition("--global 5 --subsets final-answer-set:");
    assert.equal(lines.at(-1), "Invalid subset: subset must not be empty");
  });

  test("subsets that clash are an invalid partition", async () => {
    const { lines } = await partition(
      "--global 5 --subsets final-answer-set:1/final-answer-set:2",
    );
    assert.equal(lines.at(-1), "Invalid partition: only one final answer set");
  });

  test("--raw gives the engine the subsets without createSubset", async () => {
    const { lines } = await partition(
      "--global 5 --raw --subsets final-answer-set:9",
    );
    assert.equal(
      lines.at(-1),
      "Invalid partition: item is not in the global item set",
    );
  });

  test("a Global Item Set that breaks its precondition exits with 1", async () => {
    const { lines, exitCode } = await partition(
      "--global 1 --subsets final-answer-set:1",
    );
    assert.match(
      lines.at(-1),
      /^Precondition failed: global item set must have at least 3/,
    );
    assert.equal(exitCode, 1);
  });

  test("--items gives the Global Item Set as written, such as one the engine must refuse", async () => {
    const duplicate = await partition(
      "--items 1,1,2 --subsets final-answer-set:1",
    );
    assert.equal(duplicate.lines[0], "Global Item Set: 1 1 2");
    assert.match(
      duplicate.lines.at(-1),
      /^Precondition failed: the global item set must not contain duplicates/,
    );
    assert.equal(duplicate.exitCode, 1);
    const single = await partition("--items 1 --subsets final-answer-set:1");
    assert.match(
      single.lines.at(-1),
      /^Precondition failed: the global item set must have at least 3 items/,
    );
    const named = await partition("--items 4,5,6 --subsets final-answer-set:4");
    assert.equal(named.lines.at(-1), "Remaining Item Set: 5 6");
  });

  test("subsets are required and must be well written", async () => {
    await assert.rejects(partition("--global 5"), {
      message: /^partition needs --subsets/,
    });
    await assert.rejects(partition("--global 5 --subsets 1,2"), {
      message:
        'expected subsets written kind[@owner]:items, such as player-set@1:2,3, got "1,2"',
    });
  });
});
