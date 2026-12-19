import assert from "node:assert/strict";
import { describe, test } from "node:test";

import { runCommand } from "../../../src/shared/commands.js";
import { FakeTerminal } from "../../support/fake-terminal.js";

// With the lowest values, the Final Answer Set is the first items of the
// global set and every opponent picks it too.
const lowest = (low) => low;
const noDebug = () => {};

/**
 * @param {string} command
 * @param {object} options
 * @param {string[]} [replies]
 */
async function run(command, options, replies = [], randomInteger = lowest) {
  const terminal = new FakeTerminal(replies);
  const defaults = {
    global: 10,
    "final-answer-set": 3,
    players: 4,
    "player-set": 2,
    guess: 3,
    flow: "final-answer",
    answer: "correct",
    response: "valid",
  };
  await runCommand(
    { command, options: { ...defaults, ...options } },
    { terminal, randomInteger, debugLog: noDebug },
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
    const { lines } = await run("scenario", {
      global: 5,
      "final-answer-set": 5,
    });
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
      "final-answer-set": [2, 5],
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
    run("scenario", { flow: "guessing-response", ...options });

  test("shows the sets, the guess and who showed", async () => {
    const { lines } = await guessing({});
    assert.ok(lines.includes("Player 1 set: 1 2"));
    assert.ok(lines.includes("Remaining Item Set: 9 10"));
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
      flow: "guessing-response",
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
      message:
        'unknown flow "race": expected one of final-answer, guessing-response',
    });
  });
});

describe("play-final-answer", () => {
  test("a correct answer wins at once", async () => {
    const { lines } = await run("play-final-answer", {}, ["1 2 3"]);
    assert.ok(lines.includes("Player 1 answers 1 2 3: Winner"));
    assert.ok(lines.includes("Winner: player 1"));
  });

  test("an invalid answer is explained and asked again", async () => {
    const { lines, prompts } = await run("play-final-answer", {}, [
      "1 1 2",
      "3 2 1",
    ]);
    assert.ok(
      lines.includes("Invalid final answer: duplicate item. Try again."),
    );
    assert.equal(prompts.length, 2);
    assert.ok(lines.includes("Winner: player 1"));
  });

  test("words that are not numbers are asked again", async () => {
    const { lines } = await run("play-final-answer", {}, ["one two", "1 2 3"]);
    assert.ok(lines.includes("Enter whole numbers separated by spaces."));
  });

  test("a wrong answer lets the opponents play, with one winner", async () => {
    const { lines } = await run("play-final-answer", {}, ["4 5 6"]);
    assert.ok(lines.includes("Player 1 answers 4 5 6: Eliminated"));
    assert.ok(lines.includes("Player 2 answers 1 2 3: Winner"));
    assert.equal(lines.filter((line) => line.startsWith("Winner:")).length, 1);
  });

  test("the last player left wins without answering", async () => {
    const { lines } = await run("play-final-answer", { players: 2 }, ["4 5 6"]);
    assert.ok(
      lines.includes(
        "Player 2 is the last player left and wins without answering.",
      ),
    );
  });

  test("an invalid config stops before the match", async () => {
    const { lines, prompts } = await run("play-final-answer", { players: 1 });
    assert.ok(lines.includes("Cannot play: at least 2 players are needed"));
    assert.equal(prompts.length, 0);
  });

  test("the end of input stops the game", async () => {
    const { lines } = await run("play-final-answer", {}, []);
    assert.ok(lines.includes("No answer: the match stopped."));
  });
});

// Returns the listed values in order, then the low end. "high" is the high end.
function scripted(...script) {
  return (low, high) => {
    const next = script.shift() ?? low;
    return next === "high" ? high : next;
  };
}

describe("play-guessing-response", () => {
  const play = (options, replies, randomInteger) =>
    run("play-guessing-response", options, replies, randomInteger);
  // Sets 1 and 2; the guess is 2 for [0, 0, 1], and 20 for [0, 0, "high"].
  const twoSingles = { players: 2, "player-set": 1, guess: 1 };

  test("a refused response is explained and asked again", async () => {
    const { lines, prompts } = await play({}, ["skip", "1"]);
    assert.ok(lines.includes("You are player 1 of 4. Your Player Set: 1 2"));
    assert.ok(lines.includes("Guess: 1 2 3"));
    assert.ok(
      lines.includes(
        "Invalid response: a matching item must be shown. Try again.",
      ),
    );
    assert.ok(lines.includes("Player 1 shows 1"));
    assert.ok(lines.includes("Shown: 1 by player 1"));
    assert.equal(prompts.length, 2);
  });

  test("anything but an item or skip is asked again", async () => {
    const { lines } = await play({}, ["one two", "2"]);
    assert.ok(lines.includes("Enter one item number, or skip."));
    assert.ok(lines.includes("Player 1 shows 2"));
  });

  test("after a skip an opponent can show", async () => {
    const random = scripted(0, 0, 1);
    const { lines } = await play(twoSingles, ["skip"], random);
    assert.ok(lines.includes("Player 1 skips"));
    assert.ok(lines.includes("Player 2 shows 2"));
    assert.ok(lines.includes("Shown: 2 by player 2"));
  });

  test("the sets are revealed only when the round ends", async () => {
    const random = scripted(0, 0, "high");
    const options = { ...twoSingles, global: 20 };
    const { lines } = await play(options, ["skip"], random);
    const revealed = lines.indexOf("Player 2 set: 2");
    assert.ok(revealed > lines.indexOf("Player 2 skips"));
    assert.ok(lines.includes("Shown: nothing, every player skipped"));
  });

  test("invalid settings stop before the round", async () => {
    const { lines, prompts } = await play({ "player-set": 6 });
    assert.ok(
      lines.includes("Cannot play: not enough items to deal every player set"),
    );
    assert.equal(prompts.length, 0);
  });

  test("the end of input stops the game", async () => {
    const { lines } = await play({}, []);
    assert.ok(lines.includes("No response: the round stopped."));
  });
});

describe("help", () => {
  test("lists the commands", async () => {
    const { lines } = await run("help", {});
    for (const name of ["play-final-answer", "play-guessing-response"]) {
      assert.ok(lines.some((line) => line.trim().startsWith(name)));
    }
  });

  test("plain play is no longer a command", async () => {
    await assert.rejects(run("play", {}), {
      message: 'unknown command "play": type help for the commands',
    });
  });

  test("an unknown command points to help", async () => {
    await assert.rejects(run("jump", {}), {
      message: 'unknown command "jump": type help for the commands',
    });
  });
});
