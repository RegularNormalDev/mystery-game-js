import assert from "node:assert/strict";
import { describe, test } from "node:test";

import { parseCommandLine } from "../../../src/shared/arguments.js";
import { runCommand } from "../../../src/shared/commands.js";
import { FakeTerminal } from "../../support/fake-terminal.js";

/**
 * @param {string} line The arguments of respond, as typed.
 * @returns {Promise<{ lines: string[], exitCode: number | void }>}
 */
async function respond(line) {
  const terminal = new FakeTerminal();
  const exitCode = await runCommand(
    parseCommandLine(["respond", ...line.split(" ").filter(Boolean)]),
    { terminal, randomInteger: () => 0, debugLog: () => {} },
  );
  return { lines: terminal.lines, exitCode };
}

const BASE = "--global 8 --correct 1,2 --held 3,4,5 --others 6";

describe("respond", () => {
  test("one matching item must be shown, and no response only lists the choices", async () => {
    const { lines, exitCode } = await respond(`${BASE} --guessed 1,4`);
    assert.deepEqual(lines, [
      "Responder: player 1",
      "Player Set: 3 4 5",
      "Guess: 1 4",
      "Matching items: 4",
      "Allowed responses: Show 4",
    ]);
    assert.equal(exitCode, undefined);
  });

  test("no matching item allows only Skip", async () => {
    const { lines } = await respond(`${BASE} --guessed 1,7 --skip`);
    assert.ok(lines.includes("Matching items: (none)"));
    assert.ok(lines.includes("Allowed responses: Skip"));
    assert.ok(lines.includes("Response accepted: Skip"));
  });

  test("several matching items can each be shown", async () => {
    const { lines } = await respond(`${BASE} --guessed 3,4,7 --show 4`);
    assert.ok(lines.includes("Allowed responses: Show 3, Show 4"));
    assert.ok(lines.includes("Response accepted: Show 4"));
  });

  test("the Final Answer Set and other players' items do not match", async () => {
    const { lines } = await respond(`${BASE} --guessed 1,2,6`);
    assert.ok(lines.includes("Matching items: (none)"));
  });

  test("a refused response shows the engine's reason and is not accepted", async () => {
    const { lines } = await respond(`${BASE} --guessed 1,4 --skip`);
    assert.ok(
      lines.includes("Invalid response: a matching item must be shown"),
    );
    assert.ok(!lines.some((line) => line.startsWith("Response accepted")));
  });

  test("a refused guess shows the engine's reason", async () => {
    const { lines } = await respond(`${BASE} --guessed 3,99`);
    assert.ok(lines.includes("Invalid guess: item is not in the global set"));
  });

  test("sets the engine refuses are not played, exit code 1", async () => {
    const { lines, exitCode } = await respond(
      "--global 8 --held 3,3 --guessed 1",
    );
    assert.match(lines.at(-1), /^Cannot respond: /);
    assert.equal(exitCode, 1);
  });

  test("a Global Item Set that breaks its precondition exits with 1", async () => {
    const { lines, exitCode } = await respond(
      "--global 1 --held 1 --guessed 1",
    );
    assert.match(
      lines.at(-1),
      /^Precondition failed: global set must have at least 2/,
    );
    assert.equal(exitCode, 1);
  });

  test("--responder says who answers: player 2 matches what player 2 holds", async () => {
    const { lines } = await respond(`${BASE} --guessed 1,2,6 --responder 2`);
    assert.ok(lines.includes("Responder: player 2"));
    assert.ok(lines.includes("Player Set: 6"));
    assert.ok(lines.includes("Matching items: 6"));
  });

  test("a responder with no Player Set breaks the engine's precondition, exit code 1", async () => {
    const { lines, exitCode } = await respond(
      `${BASE} --guessed 1,4 --responder 3`,
    );
    assert.ok(lines.includes("Player Set: (none)"));
    assert.match(
      lines.at(-1),
      /^Precondition failed: the responder has no Player Set/,
    );
    assert.equal(exitCode, 1);
  });

  test("both lists are required", async () => {
    await assert.rejects(respond("--held 3"), {
      message: "respond needs --held and --guessed",
    });
  });

  test("--show and --skip cannot be given together", async () => {
    await assert.rejects(respond(`${BASE} --guessed 1,4 --show 4 --skip`), {
      message: "respond takes --show or --skip, not both",
    });
  });
});
