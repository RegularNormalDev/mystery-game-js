// Final answer match, cases F, I and P: prototype/deliverable2/interaction5/turn-flow
import assert from "node:assert/strict";
import { describe, test } from "node:test";

import { InvalidFinalAnswer } from "../../src/final-answer/final-answer.js";
import {
  SubsetKind,
  partitionItemSet,
} from "../../src/shared/item-collection.js";
import { pickRandomItems } from "../../src/shared/randomness.js";
import {
  FinalAnswerPlayerStatus,
  advanceTurn,
  currentPlayer,
  isFinalAnswerMatchOver,
  playFinalAnswerTurn,
  startFinalAnswerMatch,
} from "../../src/shared/turn-flow.js";

const { Active, Eliminated, Winner } = FinalAnswerPlayerStatus;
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
    playFinalAnswerTurn(match, partition, wrongAnswer);
  }
  return match;
}

describe("game results", () => {
  test("F1 a new match has every player active and position 1 current", () => {
    const match = startFinalAnswerMatch(3);
    assert.deepEqual(statusesOf(match), [Active, Active, Active]);
    assert.equal(currentPlayer(match).position, 1);
  });

  test("F2 a correct answer makes the only winner and ends the match", () => {
    const match = playFinalAnswerTurn(
      startFinalAnswerMatch(3),
      partition,
      correctAnswer,
    );
    assert.deepEqual(statusesOf(match), [Winner, Active, Active]);
    assert.equal(isFinalAnswerMatchOver(match), true);
  });

  test("F3 a wrong answer eliminates and passes the turn", () => {
    const match = playWrongTurns(startFinalAnswerMatch(3), 1);
    assert.equal(match.players[0].status, Eliminated);
    assert.equal(currentPlayer(match).position, 2);
  });

  test("F4 advanceTurn keeps the position order", () => {
    const match = advanceTurn(playWrongTurns(startFinalAnswerMatch(3), 1));
    assert.equal(currentPlayer(match).position, 3);
  });

  test("F5 the last position wins without being asked", () => {
    const { randomInteger } = new LowestRandomSource();
    const match = playWrongTurns(startFinalAnswerMatch(3), 1);
    const opponentAnswer = pickRandomItems([1, 3, 9], 2, randomInteger);
    playFinalAnswerTurn(match, partition, opponentAnswer);
    assert.deepEqual(statusesOf(match), [Eliminated, Eliminated, Winner]);
    assert.equal(isFinalAnswerMatchOver(match), true);
  });

  test("F6 with 2 players, one wrong answer makes the other win", () => {
    const match = playWrongTurns(startFinalAnswerMatch(2), 1);
    assert.deepEqual(statusesOf(match), [Eliminated, Winner]);
  });

  test("F7 with 2 players, a correct answer leaves the other active", () => {
    const match = playFinalAnswerTurn(
      startFinalAnswerMatch(2),
      partition,
      correctAnswer,
    );
    assert.deepEqual(statusesOf(match), [Winner, Active]);
  });

  test("F8 a correct second answer makes the only winner", () => {
    const match = playWrongTurns(startFinalAnswerMatch(3), 1);
    playFinalAnswerTurn(match, partition, correctAnswer);
    assert.deepEqual(statusesOf(match), [Eliminated, Winner, Active]);
  });

  test("advancing past the last position does not wrap around", () => {
    const match = advanceTurn(
      advanceTurn(advanceTurn(startFinalAnswerMatch(2))),
    );
    assert.equal(currentPlayer(match), undefined);
  });
});

describe("invalid input", () => {
  test("I1 an invalid answer changes nothing", () => {
    const match = startFinalAnswerMatch(3);
    for (const invalidAnswer of [[], [1, 1], [1, 99], [1]]) {
      assert.throws(
        () => playFinalAnswerTurn(match, partition, invalidAnswer),
        InvalidFinalAnswer,
      );
    }
    assert.deepEqual(statusesOf(match), [Active, Active, Active]);
    assert.equal(currentPlayer(match).position, 1);
  });
});

describe("precondition failures", () => {
  test("P1 a match needs at least 2 players", () => {
    assert.throws(() => startFinalAnswerMatch(1), {
      message: /at least 2 players are needed.*got 1/,
    });
  });

  test("P2 no turn can be played once the match is over", () => {
    const match = playFinalAnswerTurn(
      startFinalAnswerMatch(3),
      partition,
      correctAnswer,
    );
    assert.throws(() => playFinalAnswerTurn(match, partition, correctAnswer), {
      message: /already over.*Winner/,
    });
  });
});
