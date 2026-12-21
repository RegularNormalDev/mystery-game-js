import assert from "node:assert/strict";
import { describe, test } from "node:test";

import { defaultOptions } from "../../../src/shared/command-line/arguments.js";
import { runCommand } from "../../../src/commands.js";
import { FakeTerminal } from "../../support/fake-terminal.js";
import { makeContext } from "../../support/menu-session.js";

async function startOf(command) {
  const events = [];
  const context = {
    ...makeContext(1, new FakeTerminal()),
    randomInteger: (low) => low,
    debugLog: (event, fields) => events.push({ event, ...fields }),
  };
  await runCommand({ command, options: defaultOptions(false) }, context);
  return events.find(({ event }) => event === "play.start");
}

describe("the play.start debug event", () => {
  // With the lowest values the items are distributed in order, from 1.
  const cases = [
    ["play-final-answer", [4, 5, 6, 7, 8, 9, 10]],
    ["play-guessing-response", [8, 9, 10]],
    ["play-guess", [8, 9, 10]],
  ];
  for (const [command, remaining] of cases) {
    test(`of ${command} has the Remaining Item Set`, async () => {
      const { remainingItemSet } = await startOf(command);
      assert.deepEqual(remainingItemSet, remaining);
    });
  }
});
