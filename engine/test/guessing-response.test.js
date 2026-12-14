// Cases T, I and P: prototype/deliverable2/interaction2/guessing-response
import assert from "node:assert/strict";
import { describe, test } from "node:test";

import {
  InvalidGuess,
  InvalidResponse,
  ResponseType,
  allowedResponses,
  matchingItems,
  respondToGuess,
} from "../src/guessing-response.js";
import { SubsetKind, partitionItemSet } from "../src/item-collection.js";

const { FinalAnswerSet, Player } = SubsetKind;
const P = partitionItemSet(
  [1, 2, 3, 4, 5, 6, 7, 8],
  [
    { kind: FinalAnswerSet, items: [1, 2], ownerPosition: null },
    { kind: Player, items: [3, 4, 5], ownerPosition: 1 },
    { kind: Player, items: [6], ownerPosition: 2 },
  ],
);

const skip = { type: ResponseType.Skip };
const show = (item) => ({ type: ResponseType.Show, item });
const allowedFor = (guess) => allowedResponses(matchingItems(P, 1, guess));
const respond = (guess, response) => respondToGuess(P, 1, guess, response);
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

const tooLarge = "subset must be smaller than the global set";
const mustShow = "a matching item must be shown";
const mustSkip = "no matching item: the response must be Skip";
const onlyMatching = "only a matching item can be shown";

describe("invalid input", () => {
  const badGuesses = [
    ["I1 an empty guess", [], "subset must not be empty"],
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
