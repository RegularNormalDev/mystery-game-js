import assert from "node:assert/strict";
import { describe, test } from "node:test";

import { runCommand } from "../../src/commands.js";
import { FakeTerminal } from "./fake-terminal.js";

// With the lowest values, the Final Answer Set is the first items of the
// global set and every opponent picks it too.
const lowest = (low) => low;
const noDebug = () => {};

/**
 * @param {string} command
 * @param {object} options
 * @param {string[]} [replies]
 */
async function run(command, options, replies = []) {
  const terminal = new FakeTerminal(replies);
  const defaults = {
    global: 10,
    subset: 3,
    players: 4,
    "player-set": 2,
    guess: 3,
    flow: "final-answer",
    answer: "correct",
    response: "valid",
  };
  await runCommand(
    { command, options: { ...defaults, ...options } },
    { terminal, randomInteger: lowest, debugLog: noDebug },
  );
  return terminal;
}

describe("scenario", () => {
  test("a correct client answer wins", async () => {
    const { lines } = await run("scenario", {});
    assert.ok(lines.includes("Client (player 1): Winner"));
    assert.ok(lines.includes("Winner: player 1"));
  });

  test("an invalid config shows the engine's reason", async () => {
    const { lines } = await run("scenario", { global: 5, subset: 5 });
    assert.ok(
      lines.includes("Reason: subset must be smaller than the global set"),
    );
  });

  test("an invalid answer shows the engine's reason", async () => {
    const { lines } = await run("scenario", { answer: "duplicate" });
    assert.ok(lines.includes("Reason: duplicate item"));
  });
});

describe("scale", () => {
  test("prints one row per combination, invalid rows kept", async () => {
    const { lines } = await run("scale", {
      global: [5],
      subset: [2, 5],
      players: [2],
    });
    assert.equal(lines.filter((line) => /^5\s/.test(line)).length, 2);
    assert.ok(
      lines.some((line) =>
        line.endsWith("subset must be smaller than the global set"),
      ),
    );
  });
});

describe("guessing scenario", () => {
  const guessing = (options) =>
    run("scenario", { flow: "guessing", ...options });

  test("shows the sets, the guess and who showed", async () => {
    const { lines } = await guessing({});
    assert.ok(lines.includes("Player 1 set: 1 2"));
    assert.ok(lines.includes("Remaining: 9 10"));
    assert.ok(lines.includes("Guess: 1 2 3"));
    assert.ok(lines.includes("Shown: 1 by player 1"));
  });

  test("a skip with a match shows the engine's reason", async () => {
    const { lines } = await guessing({ response: "skip" });
    assert.ok(lines.includes("Reason: a matching item must be shown"));
  });

  test("an item outside the sets shows the engine's reason", async () => {
    const { lines } = await guessing({ response: "outside" });
    assert.ok(lines.includes("Reason: only a matching item can be shown"));
  });

  test("scale prints one row per combination", async () => {
    const { lines } = await run("scale", {
      flow: "guessing",
      global: [6],
      players: [2],
      "player-set": [1, 4],
      guess: [2],
    });
    assert.match(lines[1], /^6\s+2\s+1\s+2\s+Completed\s+1\s+1$/);
    assert.match(lines[2], /Invalid.*not enough items to deal/);
  });

  test("an unknown response or flow is a usage error", async () => {
    await assert.rejects(guessing({ response: "lie" }), {
      message: 'unknown response "lie": expected one of valid, skip, outside',
    });
    await assert.rejects(guessing({ flow: "race" }), {
      message: 'unknown flow "race": expected one of final-answer, guessing',
    });
  });

  test("play has no guessing flow", async () => {
    await assert.rejects(run("play", { flow: "guessing" }), {
      message: 'play runs the final-answer flow only, got "guessing"',
    });
  });
});

describe("play", () => {
  test("a correct answer wins at once", async () => {
    const { lines } = await run("play", {}, ["1 2 3"]);
    assert.ok(lines.includes("Player 1 answers 1 2 3: Winner"));
    assert.ok(lines.includes("Winner: player 1"));
  });

  test("an invalid answer is explained and asked again", async () => {
    const { lines, prompts } = await run("play", {}, ["1 1 2", "3 2 1"]);
    assert.ok(lines.includes("Invalid answer: duplicate item. Try again."));
    assert.equal(prompts.length, 2);
    assert.ok(lines.includes("Winner: player 1"));
  });

  test("words that are not numbers are asked again", async () => {
    const { lines } = await run("play", {}, ["one two", "1 2 3"]);
    assert.ok(lines.includes("Enter whole numbers separated by spaces."));
  });

  test("a wrong answer lets the opponents play, with one winner", async () => {
    const { lines } = await run("play", {}, ["4 5 6"]);
    assert.ok(lines.includes("Player 1 answers 4 5 6: Eliminated"));
    assert.ok(lines.includes("Player 2 answers 1 2 3: Winner"));
    assert.equal(lines.filter((line) => line.startsWith("Winner:")).length, 1);
  });

  test("the last player left wins without answering", async () => {
    const { lines } = await run("play", { players: 2 }, ["4 5 6"]);
    assert.ok(
      lines.includes(
        "Player 2 is the last player left and wins without answering.",
      ),
    );
  });

  test("an invalid config stops before the match", async () => {
    const { lines, prompts } = await run("play", { players: 1 });
    assert.ok(lines.includes("Cannot play: at least 2 players are needed"));
    assert.equal(prompts.length, 0);
  });

  test("the end of input stops the game", async () => {
    const { lines } = await run("play", {}, []);
    assert.ok(lines.includes("No answer: the game stopped."));
  });
});

describe("help", () => {
  test("lists the commands", async () => {
    const { lines } = await run("help", {});
    assert.ok(lines.some((line) => line.startsWith("  play")));
  });

  test("an unknown command points to help", async () => {
    await assert.rejects(run("jump", {}), {
      message: 'unknown command "jump": type help for the commands',
    });
  });
});
