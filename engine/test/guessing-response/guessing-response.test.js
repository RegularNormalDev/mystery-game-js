// Cases T, I and P: prototype/deliverable3/interaction1/guessing-response
import assert from "node:assert/strict";
import { describe, test } from "node:test";

import {
  InvalidGuess,
  InvalidResponse,
  allowedResponses,
  matchingItems,
  acceptResponse,
  GuessingResponseAction,
} from "../../src/guessing-response/guessing-response.js";
import {
  ActionChoice,
  activeOrPassive,
  automaticMove,
  requiredActions,
  startMainAction,
} from "../../src/shared/action.js";
import { show, skip, withPlayerSets } from "../support/player-sets.js";
import { ScriptedRandomSource } from "../support/random-sources.js";

const P = withPlayerSets([3, 4, 5], [6]);
const allowedFor = (guess) => allowedResponses(matchingItems(P, 1, guess));
const respond = (guess, response) => acceptResponse(P, 1, guess, response);
const sorted = (items) => [...items].sort((a, b) => a - b);

describe("results", () => {
  test("T1 with no match only Skip is allowed", () => {
    assert.deepEqual(allowedFor([1, 7]), [skip]);
  });

  test("T2 Skip is accepted with no match", () => {
    assert.deepEqual(respond([1, 7], skip), skip);
  });

  test("T3 with one match it must be shown", () => {
    assert.deepEqual(allowedFor([1, 4]), [show(4)]);
  });

  test("T4 showing the one match is accepted", () => {
    assert.deepEqual(respond([1, 4], show(4)), show(4));
  });

  test("T5 with several matches any one may be shown", () => {
    assert.deepEqual(allowedFor([3, 4, 7]), [show(3), show(4)]);
  });

  test("T6 each of several matches is accepted", () => {
    assert.deepEqual(respond([3, 4, 7], show(3)), show(3));
    assert.deepEqual(respond([3, 4, 7], show(4)), show(4));
  });

  test("T7 guess order does not matter", () => {
    assert.deepEqual(sorted(matchingItems(P, 1, [4, 7, 3])), [3, 4]);
  });

  test("T8 the smallest guess can be answered", () => {
    assert.deepEqual(respond([5], show(5)), show(5));
  });

  test("T9 the largest guess matches the whole player set", () => {
    const matching = matchingItems(P, 1, [1, 2, 3, 4, 5, 6, 7]);
    assert.deepEqual(sorted(matching), [3, 4, 5]);
  });

  test("T10 other sets do not count", () => {
    assert.deepEqual(matchingItems(P, 1, [1, 2, 6]), []);
  });

  test("T11 the responder's own set counts", () => {
    assert.deepEqual(matchingItems(P, 2, [1, 2, 6]), [6]);
  });

  test("T12 the partition is unchanged", () => {
    const before = structuredClone(P);
    respond([3, 4], show(3));
    assert.deepEqual(P, before);
  });
});

function assertRejected(call, ErrorType, reason) {
  assert.throws(call, (error) => {
    assert.ok(error instanceof ErrorType);
    assert.equal(error.reason, reason);
    assert.match(error.message, /expected .*, got /);
    return true;
  });
}

const tooLarge = "guess must be smaller than the global set";
const mustShow = "a matching item must be shown";
const mustSkip = "no matching item: the response must be Skip";
const onlyMatching = "only a matching item can be shown";

describe("invalid input", () => {
  const badGuesses = [
    ["I1 an empty guess", [], "guess must not be empty"],
    ["I2 a duplicate", [3, 3], "duplicate item"],
    ["I3 an unknown item", [3, 99], "item is not in the global set"],
    ["I4 the whole set", [1, 2, 3, 4, 5, 6, 7, 8], tooLarge],
  ];

  for (const [name, guess, reason] of badGuesses) {
    test(name, () => {
      assertRejected(() => matchingItems(P, 1, guess), InvalidGuess, reason);
    });
  }

  const badResponses = [
    ["I5 skipping one match", [1, 4], skip, mustShow],
    ["I6 skipping several matches", [3, 4], skip, mustShow],
    ["I7 showing with no match", [1, 7], show(7), mustSkip],
    ["I8 showing a held item not guessed", [1, 4], show(3), onlyMatching],
    ["I9 showing a guessed item not held", [1, 4], show(1), onlyMatching],
  ];

  for (const [name, guess, response, reason] of badResponses) {
    test(name, () => {
      assertRejected(() => respond(guess, response), InvalidResponse, reason);
    });
  }
});

describe("precondition failures", () => {
  test("P1 the responder has no player set", () => {
    assert.throws(() => matchingItems(P, 3, [1]), {
      name: "Error",
      message: /no Player Set.*position 3/,
    });
  });
});

describe("as an action", () => {
  const choiceFor = (guess) => activeOrPassive(allowedFor(guess));
  const submitted = (guess, end = "low") => {
    const { randomInteger } = new ScriptedRandomSource([end]);
    return automaticMove(allowedFor(guess), randomInteger);
  };

  test("A1 with no matching item the action is passive", () => {
    assert.equal(choiceFor([1, 7]), ActionChoice.Passive);
  });

  test("A2 with one matching item the action is passive", () => {
    assert.equal(choiceFor([1, 4]), ActionChoice.Passive);
  });

  test("A3 with two matching items the action is active", () => {
    assert.equal(choiceFor([3, 4, 7]), ActionChoice.Active);
  });

  test("A4 the engine skips for an eliminated player with no match", () => {
    assert.deepEqual(submitted([1, 7]), skip);
  });

  test("A5 the engine shows the only match", () => {
    assert.deepEqual(submitted([1, 4]), show(4));
  });

  test("A6 the engine can show either of two matches", () => {
    assert.deepEqual(submitted([3, 4, 7]), show(3));
    assert.deepEqual(submitted([3, 4, 7], "high"), show(4));
  });

  test("A7 every move the engine submits is accepted", () => {
    const cases = [
      [[1, 7], "low"],
      [[1, 4], "low"],
      [[3, 4, 7], "low"],
      [[3, 4, 7], "high"],
    ];
    for (const [guess, end] of cases) {
      const response = submitted(guess, end);
      assert.deepEqual(respond(guess, response), response);
    }
  });

  test("A8 a response requires nothing next", () => {
    const action = { kind: GuessingResponseAction, actorPosition: 2 };
    assert.deepEqual(requiredActions(action, [1, 2]), []);
  });

  test("P2 a response cannot be picked without a guess", () => {
    assert.throws(
      () => startMainAction(GuessingResponseAction, 1, false),
      /must be Main/,
    );
  });
});
