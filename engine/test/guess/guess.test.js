// Cases T, I and P: prototype/deliverable3/interaction2/guess
import assert from "node:assert/strict";
import { describe, test } from "node:test";

import {
  GuessAction,
  Hidden,
  InvalidGuess,
  acceptGuess,
  guessOutcomeSeenBy,
  outcomeOfGuess,
  requiredResponses,
} from "../../src/guess/guess.js";
import {
  GuessingResponseAction,
  acceptResponse,
  allowedResponses,
  matchingItems,
} from "../../src/guessing-response/guessing-response.js";
import {
  ActionChoice,
  activeOrPassive,
  automaticMove,
  startMainAction,
} from "../../src/shared/action.js";
import {
  SubsetKind,
  partitionItemSet,
} from "../../src/shared/item-collection.js";
import { show, skip } from "../support/player-sets.js";

const tenItems = [1, 2, 3, 4, 5, 6, 7, 8, 9, 10];

/** A partition with a Final Answer Set and one Player Set per list. */
function partitionOf(globalItemSet, finalAnswer, ...playerItems) {
  const finalAnswerSet = {
    kind: SubsetKind.FinalAnswerSet,
    items: finalAnswer,
    ownerPosition: null,
  };
  const playerSets = playerItems.map((items, index) => ({
    kind: SubsetKind.PlayerSet,
    items,
    ownerPosition: index + 1,
  }));
  return partitionItemSet(globalItemSet, [finalAnswerSet, ...playerSets]);
}

const P = partitionOf(tenItems, [1, 2], [3, 4], [5, 6], [7, 8]);
const Q = partitionOf(tenItems, [1, 2, 9], [3, 4], [5, 6], [7, 8]);
const S = partitionOf([1, 2, 3], [1], [2], [3]);

const positions = [1, 2, 3];
const guessAction = startMainAction(GuessAction, 2, false);
const answer = (position, response) => ({ position, response });

/** The outcome of a guess by position 2, with these responses. */
function outcome(guess, responses, partition = P, order = positions) {
  const required = requiredResponses(partition, guessAction, guess, order);
  return outcomeOfGuess(guessAction, guess, required, responses);
}

const nothingShown = (guess) => ({
  guesserPosition: 2,
  guess,
  skippedBy: [1, 3],
  shownBy: null,
  shownItem: null,
});
const bothSkip = [answer(1, skip), answer(3, skip)];
const thirdShows7 = [answer(1, skip), answer(3, show(7))];
const outcomeT9 = () => outcome([7, 9], thirdShows7);

describe("checks the guess", () => {
  test("T1 items of both other players are accepted", () => {
    assert.deepEqual(acceptGuess(P, [3, 7]), [3, 7]);
  });

  test("T2 the guesser may bluff with their own items", () => {
    assert.deepEqual(acceptGuess(P, [5, 6]), [5, 6]);
  });

  test("T3 the items of the Final Answer Set are a guess like any", () => {
    assert.deepEqual(acceptGuess(P, [1, 2]), [1, 2]);
  });

  test("T4 the size follows the Final Answer Set", () => {
    assert.deepEqual(acceptGuess(Q, [3, 4, 7]), [3, 4, 7]);
  });

  test("T5 a guess is active even in the smallest game", () => {
    const guesses = [[1], [2], [3]];
    for (const guess of guesses) {
      assert.deepEqual(acceptGuess(S, guess), guess);
    }
    assert.equal(activeOrPassive(guesses), ActionChoice.Active);
  });
});

describe("asks the others", () => {
  test("T6 a player still in the match makes a guess", () => {
    assert.deepEqual(guessAction, { kind: GuessAction, actorPosition: 2 });
  });

  test("T7 every player but the guesser must respond", () => {
    assert.deepEqual(
      requiredResponses(P, guessAction, [3, 7], positions),
      [1, 3].map((actorPosition) => ({
        kind: GuessingResponseAction,
        actorPosition,
      })),
    );
  });
});

describe("gives the outcome", () => {
  test("T8 the first shown item ends the sub turn", () => {
    assert.deepEqual(outcome([3, 7], [answer(1, show(3))]), {
      guesserPosition: 2,
      guess: [3, 7],
      skippedBy: [],
      shownBy: 1,
      shownItem: 3,
    });
  });

  test("T9 a later player shows after a skip", () => {
    assert.deepEqual(outcomeT9(), {
      guesserPosition: 2,
      guess: [7, 9],
      skippedBy: [1],
      shownBy: 3,
      shownItem: 7,
    });
  });

  test("T10 the engine's move for an eliminated player counts", () => {
    const allowed = allowedResponses(matchingItems(P, 3, [7, 9]));
    const automatic = automaticMove(allowed, (low) => low);
    const responses = [answer(1, skip), answer(3, automatic)];
    assert.deepEqual(outcome([7, 9], responses), outcomeT9());
  });

  test("T11 nobody wins with the items of the Final Answer Set", () => {
    assert.deepEqual(outcome([1, 2], bothSkip), nothingShown([1, 2]));
  });

  test("T12 everyone skips on items no other player holds", () => {
    for (const guess of [
      [5, 6],
      [9, 10],
      [1, 5],
    ]) {
      assert.deepEqual(outcome(guess, bothSkip), nothingShown(guess));
    }
  });

  test("T19 the smallest game shows only the other player's item", () => {
    const play = (guess, response) =>
      outcome(guess, [answer(1, response)], S, [1, 2]);
    assert.equal(play([1], skip).shownBy, null);
    assert.equal(play([2], show(2)).shownItem, 2);
    assert.equal(play([2], show(2)).shownBy, 1);
    assert.equal(play([3], skip).shownBy, null);
  });
});

describe("hides the item", () => {
  test("T13 the guesser sees the shown item", () => {
    assert.equal(guessOutcomeSeenBy(outcomeT9(), 2).shownItem, 7);
  });

  test("T14 the player who showed it sees the shown item", () => {
    assert.equal(guessOutcomeSeenBy(outcomeT9(), 3).shownItem, 7);
  });

  test("T15 anyone else sees everything but the item", () => {
    const full = outcomeT9();
    const seen = guessOutcomeSeenBy(full, 1);
    assert.deepEqual(seen, { ...full, shownItem: Hidden });
    assert.equal(full.shownItem, 7);
  });

  test("T16 with nothing shown everyone sees the same", () => {
    const full = outcome([1, 2], bothSkip);
    for (const position of positions) {
      assert.deepEqual(guessOutcomeSeenBy(full, position), full);
    }
  });

  test("T17 an item that can be deduced is still hidden", () => {
    const partition = partitionOf(tenItems, [1], [3, 4], [5, 6], [7, 8]);
    const full = outcome([7], thirdShows7, partition);
    assert.equal(guessOutcomeSeenBy(full, 1).shownItem, Hidden);
  });

  test("T18 the guesser cannot tell whether another could be shown", () => {
    const seenWith = (third) => {
      const partition = partitionOf(tenItems, [1, 2], [3, 4], [5, 6], third);
      const shown = acceptResponse(partition, 3, [7, 8], show(7));
      const responses = [answer(1, skip), answer(3, shown)];
      return guessOutcomeSeenBy(outcome([7, 8], responses, partition), 2);
    };
    assert.deepEqual(seenWith([7, 8]), seenWith([7, 9]));
  });
});

describe("invalid input", () => {
  const sizeDiffers = "size differs from the Final Answer Set";
  const rejected = [
    ["I1 an empty guess", P, [], "guess must not be empty"],
    ["I2 a duplicate item", P, [3, 3], "duplicate item"],
    ["I3 an unknown item", P, [3, 99], "item is not in the global set"],
    [
      "I4 the whole set",
      P,
      tenItems,
      "guess must be smaller than the global set",
    ],
    ["I5 too few items", P, [3], sizeDiffers],
    ["I6 too many items", P, [3, 4, 7], sizeDiffers],
    ["I7 the size of another set", Q, [3, 7], sizeDiffers],
  ];
  const invalidGuess = (reason) => (error) => {
    assert.ok(error instanceof InvalidGuess);
    assert.equal(error.reason, reason);
    assert.match(error.message, /expected .*, got \[/);
    return true;
  };

  for (const [name, partition, guess, reason] of rejected) {
    test(name, () => {
      assert.throws(() => acceptGuess(partition, guess), invalidGuess(reason));
    });
  }

  test("I8 a bad guess asks nobody", () => {
    assert.throws(
      () => requiredResponses(P, guessAction, [3, 99], positions),
      invalidGuess("item is not in the global set"),
    );
  });
});

describe("precondition failures", () => {
  const required = requiredResponses(P, guessAction, [3, 7], positions);
  const judge = (guess, responses) => () =>
    outcomeOfGuess(guessAction, guess, required, responses);
  const inOrder = /respondedBy is the start of responders, in order/;

  test("P1 there must be something to guess", () => {
    const partition = partitionItemSet(tenItems, [
      { kind: SubsetKind.PlayerSet, items: [3], ownerPosition: 1 },
    ]);
    assert.throws(() => acceptGuess(partition, [3, 7]), {
      message: /no Final Answer Set/,
    });
  });

  test("P2 an eliminated player makes no guess", () => {
    assert.throws(() => startMainAction(GuessAction, 2, true), /eliminated/);
  });

  test("P3 only one item is shown per guess", () => {
    const responses = [answer(1, show(3)), answer(3, show(7))];
    assert.throws(
      judge([3, 7], responses),
      /shown is none or shown is the last of responses/,
    );
  });

  test("P4 the sub turn must be over", () => {
    assert.throws(
      judge([1, 2], [answer(1, skip)]),
      /shown is not none or size\(responses\) is equal to size\(responders\)/,
    );
  });

  test("P5 an eliminated player is not left out", () => {
    assert.throws(judge([1, 2], [answer(3, skip)]), inOrder);
  });

  test("P6 the guesser does not respond", () => {
    const responses = [answer(1, skip), answer(2, show(5))];
    assert.throws(judge([5, 6], responses), inOrder);
  });
});
