// Cases T and P: prototype/deliverable3/interaction3/action
import assert from "node:assert/strict";
import { describe, test } from "node:test";

import {
  ActionChoice,
  ActionOrigin,
  MoveSubmitter,
  activeOrPassive,
  automaticMove,
  moveSubmitter,
  requiredActions,
  startMainAction,
} from "../../src/shared/action.js";
import { ScriptedRandomSource } from "../support/random-sources.js";

// Made-up kinds, so no case depends on a real action.
const Reply = { origin: ActionOrigin.Chained, requires: null };
const Ask = { origin: ActionOrigin.Main, requires: Reply };
const Declare = { origin: ActionOrigin.Main, requires: null };

// The order after position 2, going around once.
const positions = [3, 1, 2];
const replyBy = (actorPosition) => ({ kind: Reply, actorPosition });

/** Counts the draws, so a case can see the engine takes the same step. */
class CountingRandomSource {
  calls = 0;

  randomInteger = (low) => {
    this.calls += 1;
    return low;
  };
}

describe("who acts", () => {
  test("T1 a player still in the match starts a main action", () => {
    const action = startMainAction(Ask, 2, false);
    assert.deepEqual(action, { kind: Ask, actorPosition: 2 });
  });

  test("T2 every other player is required, in order", () => {
    const required = requiredActions(startMainAction(Ask, 2, false), positions);
    assert.deepEqual(required, [replyBy(3), replyBy(1)]);
  });

  test("T3 in the smallest match one player is required", () => {
    const required = requiredActions(startMainAction(Ask, 1, false), [2, 1]);
    assert.deepEqual(required, [replyBy(2)]);
  });

  test("T4 an action that requires nothing names nobody", () => {
    const action = startMainAction(Declare, 2, false);
    assert.deepEqual(requiredActions(action, positions), []);
  });

  test("T5 the chain ends at the chained action", () => {
    assert.deepEqual(requiredActions(replyBy(1), positions), []);
  });
});

describe("active or passive", () => {
  test("T6 one allowed move is a passive action", () => {
    assert.equal(activeOrPassive(["a"]), ActionChoice.Passive);
  });

  test("T7 two allowed moves are an active action", () => {
    assert.equal(activeOrPassive(["a", "b"]), ActionChoice.Active);
  });
});

describe("who submits the move", () => {
  test("T8 a player still in the match submits their own move", () => {
    assert.equal(moveSubmitter(false), MoveSubmitter.Actor);
  });

  test("T9 the engine submits for an eliminated player", () => {
    assert.equal(moveSubmitter(true), MoveSubmitter.Engine);
  });

  test("T10 the engine submits the only allowed move", () => {
    const { randomInteger } = new ScriptedRandomSource(["low"]);
    assert.equal(automaticMove(["a"], randomInteger), "a");
  });

  test("T11 the engine can pick the first and the last move", () => {
    const { randomInteger } = new ScriptedRandomSource(["low", "high"]);
    const moves = ["a", "b", "c"];
    assert.equal(automaticMove(moves, randomInteger), "a");
    assert.equal(automaticMove(moves, randomInteger), "c");
  });

  test("T12 one move or several, the engine draws exactly once", () => {
    for (const moves of [["a"], ["a", "b", "c"]]) {
      const source = new CountingRandomSource();
      automaticMove(moves, source.randomInteger);
      assert.equal(source.calls, 1);
    }
  });
});

describe("precondition failures", () => {
  test("P1 an eliminated player starts no main action", () => {
    assert.throws(() => startMainAction(Ask, 2, true), /eliminated/);
  });

  test("P2 a chained action cannot be picked", () => {
    assert.throws(() => startMainAction(Reply, 2, false), /must be Main/);
  });

  test("P3 a main action is never required", () => {
    const kind = { origin: ActionOrigin.Main, requires: Declare };
    const action = startMainAction(kind, 2, false);
    assert.throws(() => requiredActions(action, positions), /must be Chained/);
  });

  test("P4 an action with no allowed move cannot be classified", () => {
    assert.throws(() => activeOrPassive([]), /at least 1/);
  });

  test("P5 the engine cannot pick from no moves", () => {
    const { randomInteger } = new ScriptedRandomSource([]);
    assert.throws(() => automaticMove([], randomInteger), /at least 1/);
  });
});
