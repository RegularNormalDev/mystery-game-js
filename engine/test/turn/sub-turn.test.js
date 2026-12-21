// Guessing response round, cases G, I and P: prototype/deliverable3/interaction4/turn/sub-turn
import assert from "node:assert/strict";
import { describe, test } from "node:test";

import { GuessAction, InvalidGuess } from "../../src/action/guess/guess.js";
import { InvalidResponse } from "../../src/action/guessing-response/guessing-response.js";
import { startMainAction } from "../../src/action/action.js";
import {
  currentResponder,
  isGuessingResponseRoundOver,
  outcomeOfGuessingResponseRound,
  playGuessingResponseTurn,
  positionsAfter,
  randomResponse,
  startGuessingResponseRound,
} from "../../src/turn/sub-turn.js";
import { partitionOf, tenItems } from "../support/partitions.js";
import { show, skip } from "../support/player-sets.js";

const P = partitionOf(tenItems, [1, 2], [3, 4], [5, 6], [7, 8], [9, 10]);

function start(guess, guesser = 1, playerCount = 4, partition = P) {
  const action = startMainAction(GuessAction, guesser, false);
  return startGuessingResponseRound(partition, action, guess, playerCount);
}

function play(guess, ...responses) {
  const round = start(guess);
  for (const response of responses) {
    playGuessingResponseTurn(round, P, response);
  }
  return round;
}

const asked = (round) => round.required.map((action) => action.actorPosition);

function assertOutcome(round, shownBy, shownItem, skippedBy) {
  assert.equal(isGuessingResponseRoundOver(round), true);
  const outcome = outcomeOfGuessingResponseRound(round);
  assert.equal(outcome.shownBy, shownBy);
  assert.equal(outcome.shownItem, shownItem);
  assert.deepEqual(outcome.skippedBy, skippedBy);
}

describe("who is asked", () => {
  test("G1 the player after the guesser is asked first", () => {
    const round = start([5, 1]);
    assert.deepEqual(asked(round), [2, 3, 4]);
    assert.equal(currentResponder(round), 2);
    assert.equal(isGuessingResponseRoundOver(round), false);
  });

  test("G9 the order goes around once", () => {
    assert.deepEqual(asked(start([7, 1], 2)), [3, 4, 1]);
  });

  test("G10 after the last position comes the first", () => {
    assert.deepEqual(asked(start([5, 1], 4)), [1, 2, 3]);
  });

  test("G11 in the smallest game one player is asked", () => {
    const smallest = partitionOf([1, 2, 3], [1], [2], [3]);
    assert.deepEqual(asked(start([3], 1, 2, smallest)), [2]);
  });

  test("every position follows, ending with this one", () => {
    assert.deepEqual(positionsAfter(2, 3), [3, 1, 2]);
  });
});

describe("how it goes", () => {
  test("G2 the first shown item ends the round", () => {
    assertOutcome(play([5, 7], show(5)), 2, 5, []);
  });

  test("G3 a skip passes the turn", () => {
    const round = play([7, 1], skip);
    assert.equal(isGuessingResponseRoundOver(round), false);
    assert.equal(currentResponder(round), 3);
  });

  test("G4 a later player can show", () => {
    assertOutcome(play([7, 8], skip, show(8)), 3, 8, [2]);
  });

  test("G5 the last player can show", () => {
    assertOutcome(play([9, 1], skip, skip, show(9)), 4, 9, [2, 3]);
  });

  test("G6 the round ends after the last player skips", () => {
    assertOutcome(play([1, 3], skip, skip, skip), null, null, [2, 3, 4]);
  });

  test("the round keeps its own copy of the guess", () => {
    const guess = [5, 1];
    const round = start(guess);
    guess.push(4);
    assert.deepEqual(round.guess, [5, 1]);
  });
});

describe("a random response", () => {
  test("G12 it picks among the allowed responses", () => {
    const round = start([5, 6]);
    assert.deepEqual(
      randomResponse(round, P, (low) => low),
      show(5),
    );
    assert.deepEqual(
      randomResponse(round, P, (low, high) => high),
      show(6),
    );
    assert.deepEqual(round.responses, []);
  });

  test("G13 with one allowed response it gives that one", () => {
    const lowest = (low) => low;
    assert.deepEqual(randomResponse(start([5, 1]), P, lowest), show(5));
    assert.deepEqual(randomResponse(start([7, 1]), P, lowest), skip);
  });
});

describe("invalid input", () => {
  const rejected = [
    ["I2 a refused skip", [5, 1], skip],
    ["I3 a refused show", [7, 1], show(7)],
  ];

  for (const [name, guess, response] of rejected) {
    test(name, () => {
      const round = start(guess);
      assert.throws(
        () => playGuessingResponseTurn(round, P, response),
        InvalidResponse,
      );
      assert.equal(currentResponder(round), 2);
      assert.deepEqual(round.responses, []);
    });
  }

  test("I5 a bad guess starts no round", () => {
    assert.throws(() => start([5, 99]), InvalidGuess);
  });
});

const roundOver = { message: /round is already over/ };

describe("precondition failures", () => {
  test("P3 a round needs at least 2 players", () => {
    assert.throws(() => start([3, 4], 1, 1), {
      message: /at least 2 players/,
    });
  });

  test("P4 no turn after an item was shown", () => {
    const round = play([5, 7], show(5));
    assert.throws(() => playGuessingResponseTurn(round, P, skip), roundOver);
  });

  test("P5 no turn after everyone skipped", () => {
    const round = play([1, 3], skip, skip, skip);
    assert.throws(() => playGuessingResponseTurn(round, P, skip), roundOver);
  });

  test("P6 a player without a Player Set cannot respond", () => {
    const round = start([1, 3], 1, 5);
    for (let turn = 0; turn < 3; turn += 1) {
      playGuessingResponseTurn(round, P, skip);
    }
    assert.throws(() => playGuessingResponseTurn(round, P, skip), {
      message: /no Player Set.*position 5/,
    });
  });

  test("P7 an unfinished round has no outcome", () => {
    assert.throws(() => outcomeOfGuessingResponseRound(start([5, 1])), {
      message: /size\(responses\) is equal to size\(responders\)/,
    });
  });

  test("P8 the guesser must be in the round", () => {
    assert.throws(() => start([5, 1], 5), { message: /expected 1 to 4/ });
  });
});
