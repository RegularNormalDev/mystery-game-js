// Guessing round, cases G, I and P: prototype/deliverable2/interaction4/turn-flow, section 5
import assert from "node:assert/strict";
import { describe, test } from "node:test";

import { InvalidGuess, InvalidResponse } from "../src/guessing-response.js";
import {
  PlayerStatus,
  currentPlayer,
  isGuessingRoundOver,
  playGuessTurn,
  playTurn,
  startGuessingRound,
  startMatch,
} from "../src/turn-flow.js";
import { show, skip, withPlayerSets } from "./support/player-sets.js";

const P = withPlayerSets([3], [4, 5], [6]);

function play(guess, ...responses) {
  const round = startGuessingRound(3, guess);
  for (const response of responses) {
    playGuessTurn(round, P, response);
  }
  return round;
}

function assertShown(round, position, item) {
  assert.equal(isGuessingRoundOver(round), true);
  assert.equal(round.shownBy, position);
  assert.equal(round.shownItem, item);
}

function assertWaitingFor(round, position) {
  assert.equal(isGuessingRoundOver(round), false);
  assert.equal(currentPlayer(round.match).position, position);
  assert.equal(round.shownBy, null);
  assert.equal(round.shownItem, null);
}

describe("results", () => {
  test("G1 a new round asks position 1", () => {
    assertWaitingFor(play([3, 7]), 1);
  });

  test("G2 the first shown item ends the round", () => {
    assertShown(play([3, 4], show(3)), 1, 3);
  });

  test("G3 a skip passes the turn", () => {
    assertWaitingFor(play([4, 7], skip), 2);
  });

  test("G4 a later player can show", () => {
    assertShown(play([4, 5], skip, show(5)), 2, 5);
  });

  test("G5 the last player can show", () => {
    assertShown(play([6], skip, skip, show(6)), 3, 6);
  });

  test("G6 the round ends after the last player skips", () => {
    assertShown(play([7, 8], skip, skip, skip), null, null);
  });

  test("G7 a round has no winner and no elimination", () => {
    const { match } = play([6], skip, skip, show(6));
    assert.ok(
      match.players.every((player) => player.status === PlayerStatus.Active),
    );
  });

  test("G8 a round and a match do not affect each other", () => {
    const match = playTurn(startMatch(3), P, [3, 4]);
    const before = structuredClone(match);
    const round = play([7], skip);
    assert.equal(match.players[0].status, PlayerStatus.Eliminated);
    assert.deepEqual(match, before);
    assertWaitingFor(round, 2);
    assertWaitingFor(play([7]), 1);
  });

  test("the round keeps its own copy of the guess", () => {
    const guess = [3];
    const round = startGuessingRound(3, guess);
    guess.push(4);
    assert.deepEqual(round.guess, [3]);
  });
});

describe("invalid input", () => {
  const rejected = [
    ["I2 a refused skip", [3, 7], skip, InvalidResponse],
    ["I3 a refused show", [4, 7], show(4), InvalidResponse],
    ["I4 an invalid guess", [99], skip, InvalidGuess],
  ];

  for (const [name, guess, response, ErrorType] of rejected) {
    test(name, () => {
      const round = startGuessingRound(3, guess);
      assert.throws(() => playGuessTurn(round, P, response), ErrorType);
      assertWaitingFor(round, 1);
    });
  }
});

const roundOver = { message: /round is already over/ };

describe("precondition failures", () => {
  test("P3 a round needs at least 2 players", () => {
    assert.throws(() => startGuessingRound(1, [3]), {
      message: /at least 2 players/,
    });
  });

  test("P4 no turn after an item was shown", () => {
    const round = play([3], show(3));
    assert.throws(() => playGuessTurn(round, P, skip), roundOver);
  });

  test("P5 no turn after everyone skipped", () => {
    const round = play([7], skip, skip, skip);
    assert.throws(() => playGuessTurn(round, P, skip), roundOver);
  });

  test("P6 a player without a Player Set cannot respond", () => {
    const round = startGuessingRound(4, [7]);
    for (let turn = 0; turn < 3; turn += 1) {
      playGuessTurn(round, P, skip);
    }
    assert.throws(() => playGuessTurn(round, P, skip), {
      message: /no Player Set.*position 4/,
    });
  });
});
