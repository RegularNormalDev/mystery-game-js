// Cases F1-F14: prototype/deliverable1/interaction5/turn-flow
import assert from "node:assert/strict";
import { test } from "node:test";

import { InvalidFinalAnswer } from "../src/final-answer.js";
import { pickRandomItems } from "../src/randomness.js";
import {
  PlayerStatus,
  advance,
  currentPlayer,
  isOver,
  playTurn,
  startMatch,
} from "../src/turn-flow.js";

const { Active, Eliminated, Winner } = PlayerStatus;
const correctCollection = [1, 9];
const correctAnswer = [9, 1];
const wrongAnswer = [1, 3];

class LowestRandomSource {
  randomInteger = (low) => low;
}

function statusesOf(match) {
  return match.players.map((player) => player.status);
}

function playWrongTurns(match, turns) {
  for (let turn = 0; turn < turns; turn += 1) {
    playTurn(match, correctCollection, wrongAnswer);
  }
  return match;
}

test("F1 a new match has every player active and position 1 current", () => {
  const match = startMatch(3);
  assert.deepEqual(statusesOf(match), [Active, Active, Active]);
  assert.equal(currentPlayer(match).position, 1);
});

test("F2 a match needs at least 2 players", () => {
  assert.throws(() => startMatch(1), {
    message: /at least 2 players are needed.*got 1/,
  });
});

test("F3 a correct answer makes the only winner and ends the match", () => {
  const match = playTurn(startMatch(3), correctCollection, correctAnswer);
  assert.deepEqual(statusesOf(match), [Winner, Active, Active]);
  assert.equal(isOver(match), true);
});

test("F4 a wrong answer eliminates and passes the turn", () => {
  const match = playWrongTurns(startMatch(3), 1);
  assert.equal(match.players[0].status, Eliminated);
  assert.equal(currentPlayer(match).position, 2);
});

test("F5 advance keeps the position order", () => {
  const match = advance(playWrongTurns(startMatch(3), 1));
  assert.equal(currentPlayer(match).position, 3);
});

// F6 also says "wrong answer" for position 3, which would eliminate it as the pseudocode does.
// Its expected result only happens when position 3 never has to answer.
test("F6 the last position wins once the others are eliminated", () => {
  const match = playWrongTurns(startMatch(3), 2);
  assert.equal(match.players[2].status, Winner);
  assert.equal(isOver(match), true);
});

test("F7 the last position wins without being asked", () => {
  const match = playWrongTurns(startMatch(3), 2);
  assert.deepEqual(statusesOf(match), [Eliminated, Eliminated, Winner]);
  assert.equal(isOver(match), true);
});

test("F8 with 2 players, one wrong answer makes the other win", () => {
  const match = playWrongTurns(startMatch(2), 1);
  assert.deepEqual(statusesOf(match), [Eliminated, Winner]);
});

test("F9 the third player wins after two wrong answers", () => {
  const match = playWrongTurns(startMatch(3), 2);
  assert.deepEqual(statusesOf(match), [Eliminated, Eliminated, Winner]);
});

test("F10 an opponent can answer with random picks", () => {
  const { randomInteger } = new LowestRandomSource();
  const match = playWrongTurns(startMatch(3), 1);
  const opponentAnswer = pickRandomItems([1, 3, 9], 2, randomInteger);
  playTurn(match, correctCollection, opponentAnswer);
  assert.deepEqual(statusesOf(match), [Eliminated, Eliminated, Winner]);
});

test("F11 no turn can be played once the match is over", () => {
  const match = playTurn(startMatch(3), correctCollection, correctAnswer);
  assert.throws(() => playTurn(match, correctCollection, correctAnswer), {
    message: /already over.*Winner/,
  });
});

test("F12 an invalid answer changes nothing", () => {
  const match = startMatch(3);
  for (const invalidAnswer of [[], [1, 1]]) {
    assert.throws(
      () => playTurn(match, correctCollection, invalidAnswer),
      InvalidFinalAnswer,
    );
  }
  assert.deepEqual(statusesOf(match), [Active, Active, Active]);
  assert.equal(currentPlayer(match).position, 1);
});

test("F13 with 2 players, a correct answer leaves the other active", () => {
  const match = playTurn(startMatch(2), correctCollection, correctAnswer);
  assert.deepEqual(statusesOf(match), [Winner, Active]);
});

test("F14 a correct second answer makes the only winner", () => {
  const match = playWrongTurns(startMatch(3), 1);
  playTurn(match, correctCollection, correctAnswer);
  assert.deepEqual(statusesOf(match), [Eliminated, Winner, Active]);
});

test("advancing past the last position does not wrap around", () => {
  const match = advance(advance(advance(startMatch(2))));
  assert.equal(currentPlayer(match), undefined);
});
