import assert from "node:assert/strict";
import { describe, test } from "node:test";

import { playGuess } from "../../../src/guess/play-guess.js";
import { defaultOptions } from "../../../src/shared/command-line/arguments.js";
import { FakeTerminal } from "../../support/fake-terminal.js";
import { makeContext } from "../../support/menu-session.js";

// With the lowest values: the Final Answer Set is 1, player 1 holds 2 and
// player 2 holds 3.
const smallest = {
  global: 3,
  players: 2,
  "final-answer-set": 1,
  "player-set": 1,
};

async function play(replies, options = smallest) {
  const terminal = new FakeTerminal(replies);
  const context = { ...makeContext(1, terminal), randomInteger: (low) => low };
  await playGuess({ ...defaultOptions(false), ...options }, context);
  return terminal;
}

describe("play-guess", () => {
  test("shows the client their own set only, before asking", async () => {
    const { lines } = await play([]);
    assert.deepEqual(lines, [
      "Global Item Set: 1 2 3",
      "You are player 1 of 2. Your Player Set: 2",
      "No guess: the round stopped.",
    ]);
  });

  test("the client sees the item an opponent shows", async () => {
    const { lines } = await play(["3"]);
    assert.ok(lines.includes("Player 2 shows 3"));
    assert.ok(lines.includes("Final Answer Set: 1"));
    assert.ok(lines.includes("Player 2 set: 3"));
    assert.equal(lines.at(-1), "Shown: 3 by player 2");
  });

  test("nothing is shown when every opponent skips", async () => {
    const { lines } = await play(["1"]);
    assert.ok(lines.includes("Player 2 skips"));
    assert.equal(lines.at(-1), "Shown: nothing, every player skipped");
  });

  test("a guess the engine refuses is explained and asked again", async () => {
    const { lines, prompts } = await play(["9", "", "3"]);
    assert.ok(
      lines.includes(
        "Invalid guess: item is not in the global item set. Try again.",
      ),
    );
    assert.ok(
      lines.includes("Invalid guess: guess must not be empty. Try again."),
    );
    assert.equal(prompts.length, 3);
  });

  test("words that are not numbers are asked again", async () => {
    const { lines } = await play(["three", "3"]);
    assert.ok(lines.includes("Enter whole numbers separated by spaces."));
    assert.ok(lines.includes("Player 2 shows 3"));
  });

  test("sizes the engine rejects are not played", async () => {
    const { lines, prompts } = await play([], { ...smallest, players: 1 });
    assert.deepEqual(lines, ["Cannot play: at least 2 players are needed"]);
    assert.equal(prompts.length, 0);
  });
});
