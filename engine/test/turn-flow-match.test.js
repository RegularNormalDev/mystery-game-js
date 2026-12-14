// Final answer match, cases F, I and P: prototype/deliverable2/interaction4/turn-flow
import assert from "node:assert/strict";
import { describe, test } from "node:test";

import { InvalidFinalAnswer } from "../src/final-answer.js";
import { SubsetKind, partitionItemSet } from "../src/item-collection.js";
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
const partition = partitionItemSet(
  [1, 2, 3, 4, 5, 6, 7, 8, 9],
  [{ kind: SubsetKind.FinalAnswerSet, items: [1, 9], ownerPosition: null }],
);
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
    playTurn(match, partition, wrongAnswer);
  }
  return match;
}

describe("game results", () => {
  test("F1 a new match has every player active and position 1 current", () => {
    const match = startMatch(3);
    assert.deepEqual(statusesOf(match), [Active, Active, Active]);
    assert.equal(currentPlayer(match).position, 1);
  });

  test("F2 a correct answer makes the only winner and ends the match", () => {
    const match = playTurn(startMatch(3), partition, correctAnswer);
    assert.deepEqual(statusesOf(match), [Winner, Active, Active]);
    assert.equal(isOver(match), true);
  });

  test("F3 a wrong answer eliminates and passes the turn", () => {
    const match = playWrongTurns(startMatch(3), 1);
    assert.equal(match.players[0].status, Eliminated);
    assert.equal(currentPlayer(match).position, 2);
  });

  test("F4 advance keeps the position order", () => {
    const match = advance(playWrongTurns(startMatch(3), 1));
    assert.equal(currentPlayer(match).position, 3);
  });

  test("F5 the last position wins without being asked", () => {
    const { randomInteger } = new LowestRandomSource();
    const match = playWrongTurns(startMatch(3), 1);
    const opponentAnswer = pickRandomItems([1, 3, 9], 2, randomInteger);
    playTurn(match, partition, opponentAnswer);
    assert.deepEqual(statusesOf(match), [Eliminated, Eliminated, Winner]);
    assert.equal(isOver(match), true);
  });

  test("F6 with 2 players, one wrong answer makes the other win", () => {
    const match = playWrongTurns(startMatch(2), 1);
    assert.deepEqual(statusesOf(match), [Eliminated, Winner]);
  });

  test("F7 with 2 players, a correct answer leaves the other active", () => {
    const match = playTurn(startMatch(2), partition, correctAnswer);
    assert.deepEqual(statusesOf(match), [Winner, Active]);
  });

  test("F8 a correct second answer makes the only winner", () => {
    const match = playWrongTurns(startMatch(3), 1);
    playTurn(match, partition, correctAnswer);
    assert.deepEqual(statusesOf(match), [Eliminated, Winner, Active]);
  });

  test("advancing past the last position does not wrap around", () => {
    const match = advance(advance(advance(startMatch(2))));
    assert.equal(currentPlayer(match), undefined);
  });
});

describe("invalid input", () => {
  test("I1 an invalid answer changes nothing", () => {
    const match = startMatch(3);
    for (const invalidAnswer of [[], [1, 1], [1, 99], [1]]) {
      assert.throws(
        () => playTurn(match, partition, invalidAnswer),
        InvalidFinalAnswer,
      );
    }
    assert.deepEqual(statusesOf(match), [Active, Active, Active]);
    assert.equal(currentPlayer(match).position, 1);
  });
});

describe("precondition failures", () => {
  test("P1 a match needs at least 2 players", () => {
    assert.throws(() => startMatch(1), {
      message: /at least 2 players are needed.*got 1/,
    });
  });

  test("P2 no turn can be played once the match is over", () => {
    const match = playTurn(startMatch(3), partition, correctAnswer);
    assert.throws(() => playTurn(match, partition, correctAnswer), {
      message: /already over.*Winner/,
    });
  });
});
