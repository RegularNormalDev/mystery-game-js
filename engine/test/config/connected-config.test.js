// Whole matches, cases M, K, O, MI and R: prototype/deliverable3/interaction4/config/connected-config
import assert from "node:assert/strict";
import { describe, test } from "node:test";

import {
  randomOpponentAction,
  runMatchScale,
  runMatchScenario,
} from "../../src/config/connected-config.js";
import { FinalAnswerAction } from "../../src/action/final-answer/final-answer.js";
import { GuessAction, Hidden } from "../../src/action/guess/guess.js";
import { GuessingResponseAction } from "../../src/action/guessing-response/guessing-response.js";
import { invalidSizes, sizes, smallest } from "../support/guess-scenarios.js";
import {
  OpponentScript,
  clientGuess as guess,
  clientAnswer as answer,
  matchClient,
  opponentAnswer,
  opponentGuess,
  showFirst,
} from "../support/match-scenarios.js";
import { SeededRandomSource } from "../support/random-sources.js";
import { skip, show } from "../support/player-sets.js";

function play(actions, turns = [], respond = showFirst, settings = sizes) {
  const client = matchClient(actions, respond);
  const opponents = new OpponentScript(turns);
  const config = { ...settings, ...opponents.startWith(client) };
  const result = runMatchScenario(config, opponents.randomInteger);
  return { result, client };
}

const statusOf = (result) => [result.status, result.clientStatus];
const positionsOf = (result) =>
  result.playedTurns.map((turn) => turn.action.actorPosition);
const winners = (result) =>
  result.seenBy[0].players.filter((player) => player.status === "Winner");

describe("a whole match", () => {
  test("M1 a correct first answer wins before any opponent plays", () => {
    const { result } = play([answer([1, 2])]);
    assert.deepEqual(statusOf(result), ["Completed", "Winner"]);
    assert.equal(result.playedTurns.length, 1);
  });

  test("M2 the turns go around", () => {
    const { result } = play([guess([5, 7]), answer([1, 2])]);
    assert.equal(result.winnerPosition, 1);
    assert.deepEqual(positionsOf(result), [1, 2, 3, 1]);
  });

  test("M3 an eliminated client is never asked again", () => {
    const { result, client } = play(
      [answer([1, 3])],
      [opponentGuess([3, 9]), opponentAnswer([1, 2])],
      () => assert.fail("the client was asked to respond"),
    );
    assert.equal(result.clientStatus, "Eliminated");
    assert.equal(result.winnerPosition, 3);
    assert.equal(result.playedTurns.length, 3);
    assert.equal(result.playedTurns[1].outcome.shownBy, 1);
    assert.equal(result.playedTurns[1].outcome.shownItem, 3);
    assert.equal(client.views.length, 1);
  });

  test("M4 the last player left wins without answering", () => {
    const { result } = play(
      [guess([9, 10])],
      [opponentAnswer([1, 3]), opponentAnswer([1, 3])],
    );
    assert.deepEqual(statusOf(result), ["Completed", "Winner"]);
    assert.equal(result.playedTurns.length, 3);
  });

  test("M5 an opponent can win", () => {
    const { result } = play([guess([9, 10])], [opponentAnswer([1, 2])]);
    assert.equal(result.winnerPosition, 2);
    assert.equal(result.clientStatus, "Active");
    assert.equal(result.playedTurns.length, 2);
  });

  test("M6 the client chooses which item to show", () => {
    for (const item of [3, 4]) {
      const { result } = play(
        [guess([9, 10])],
        [opponentGuess([3, 4]), opponentAnswer([1, 2])],
        () => show(item),
      );
      assert.equal(result.playedTurns[1].outcome.shownItem, item);
    }
  });

  test("M7 the smallest game", () => {
    const { result } = play(
      [guess([3]), answer([1])],
      [opponentGuess([2])],
      showFirst,
      smallest,
    );
    assert.equal(result.winnerPosition, 1);
    assert.deepEqual(
      result.playedTurns.map((turn) => turn.outcome.shownItem),
      [3, 2, undefined],
    );
  });

  test("M8 every match ends with exactly one winner", () => {
    const { randomInteger } = new SeededRandomSource();
    for (let run = 0; run < 200; run += 1) {
      const client = matchClient([], showFirst);
      const result = runMatchScenario({ ...sizes, ...client }, randomInteger);
      assert.equal(winners(result).length, 1);
    }
  });
});

describe("what the client knows", () => {
  test("K1 on the first turn, only their own set", () => {
    const [view] = play([answer([1, 2])]).client.views;
    assert.deepEqual(view.playerSet, [3, 4]);
    assert.equal(view.globalItemSet.length, 10);
    assert.equal(view.finalAnswerSetSize, 2);
    assert.deepEqual(view.playedTurns, []);
    assert.equal(view.finalAnswerSet, Hidden);
    assert.ok(view.players.every((player) => player.status === "Active"));
  });

  test("K2 on the second turn, what happened as they may see it", () => {
    const { client } = play(
      [guess([5, 7]), answer([1, 2])],
      [opponentGuess([7, 9]), opponentAnswer([1, 5])],
    );
    const view = client.views[1];
    const [own, other, final] = view.playedTurns;
    assert.equal(own.outcome.shownItem, 5);
    assert.equal(other.outcome.shownItem, Hidden);
    assert.deepEqual([final.move, final.outcome], [[1, 5], "Lost"]);
    assert.equal(view.players[2].status, "Eliminated");
    assert.equal(view.finalAnswerSet, Hidden);
  });

  test("K3 to respond, they get the guess and who is asking", () => {
    const asked = [];
    play(
      [guess([9, 10])],
      [opponentGuess([3, 9]), opponentAnswer([1, 2])],
      (view, items) => {
        asked.push([view.currentPosition, items]);
        return show(3);
      },
    );
    assert.deepEqual(asked, [[2, [3, 9]]]);
  });

  test("K4 when over, everyone sees the Final Answer Set", () => {
    const { result } = play([guess([5, 7]), answer([1, 2])]);
    assert.deepEqual(
      result.seenBy.map((view) => view.finalAnswerSet),
      [
        [1, 2],
        [1, 2],
        [1, 2],
      ],
    );
  });
});

describe("opponents", () => {
  const items = sizes.globalSize;
  const globalItemSet = Array.from({ length: items }, (_, i) => i + 1);

  test("O1 about 1 turn in 5 is a Final Answer", () => {
    const { randomInteger } = new SeededRandomSource();
    const kinds = Array.from(
      { length: 5000 },
      () => randomOpponentAction(globalItemSet, 2, randomInteger).kind,
    );
    const answers = kinds.filter((kind) => kind === FinalAnswerAction).length;
    assert.ok(answers >= 800 && answers <= 1200, `got ${answers}`);
    assert.equal(
      kinds.filter((kind) => kind === GuessAction).length,
      5000 - answers,
    );
  });

  test("O2 the draws choose the action and its items", () => {
    const lowest = randomOpponentAction(globalItemSet, 2, (low) => low);
    const highest = randomOpponentAction(globalItemSet, 2, (low, high) => high);
    assert.deepEqual(lowest, { kind: FinalAnswerAction, move: [1, 2] });
    assert.deepEqual(highest, { kind: GuessAction, move: [10, 1] });
  });
});

function assertInvalid(result, reason) {
  assert.equal(result.status, "Invalid");
  assert.equal(result.reason, reason);
  assert.equal(result.winnerPosition, null);
}

describe("invalid input", () => {
  test("MI1 invalid sizes never ask the client", () => {
    for (const [, changes, reason] of invalidSizes) {
      const settings = { ...sizes, ...changes };
      const { result, client } = play([], [], showFirst, settings);
      assertInvalid(result, reason);
      assert.equal(client.views.length, 0);
    }
  });

  test("MI2 an invalid guess ends the scenario", () => {
    const cases = [
      [[], "guess must not be empty"],
      [[5, 5], "duplicate item"],
      [[5, 99], "item is not in the global item set"],
      [[5], "size differs from the Final Answer Set"],
    ];
    for (const [move, reason] of cases) {
      assertInvalid(play([guess(move)]).result, reason);
    }
  });

  test("MI3 an invalid Final Answer ends the scenario", () => {
    const { result } = play([answer([1])]);
    assertInvalid(result, "size differs from the Final Answer Set");
  });

  test("MI4 an invalid response ends the scenario", () => {
    const { result } = play(
      [guess([9, 10])],
      [opponentGuess([3, 9])],
      () => skip,
    );
    assertInvalid(result, "a matching item must be shown");
  });

  test("MI5 a chained action cannot be picked", () => {
    const chosen = { kind: GuessingResponseAction, move: [5, 7] };
    const { result } = play([chosen]);
    assertInvalid(result, "a main action is a guess or a Final Answer");
  });

  test("an error of the client is not an invalid move", () => {
    const client = {
      clientActionFor: () => {
        throw new TypeError("bug");
      },
      clientResponseFor: showFirst,
    };
    assert.throws(
      () => runMatchScenario({ ...sizes, ...client }, (low) => low),
      TypeError,
    );
  });
});

describe("scale runs", () => {
  function scale() {
    const { clientActionFor, clientResponseFor } = matchClient([], showFirst);
    const { randomInteger } = new SeededRandomSource();
    return runMatchScale(
      [2, 10],
      [2],
      [2, 3],
      [1, 2],
      clientActionFor,
      clientResponseFor,
      randomInteger,
    );
  }

  test("R1 one row per combination, each completed one with a winner", () => {
    const report = scale();
    assert.equal(report.length, 8);
    for (const result of report) {
      if (result.status === "Invalid") {
        assert.equal(
          result.reason,
          "global item set must have at least 3 items",
        );
      } else {
        assert.equal(winners(result).length, 1);
      }
    }
    assert.equal(
      report.filter((result) => result.status === "Completed").length,
      4,
    );
  });

  test("R2 a fixed random source repeats the report", () => {
    assert.deepEqual(scale(), scale());
  });
});
