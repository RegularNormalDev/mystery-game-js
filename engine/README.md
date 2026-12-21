# mystery-game-engine

The game as a Node library: plain JavaScript (ES modules), Node 22 or later, no runtime dependencies, no I/O. It implements the pseudocode in `prototype/`, which is the source of truth for every rule. The words used here are those of `prototype/vocabulary.md`.

## The game in short

- The **Global Item Set** is the numbers from 1 to its size.
- A hidden **Final Answer Set** is drawn from it, and each player gets a **Player Set** from what is left. No two sets share an item.
- On a **main turn**, a player either makes a **guess** or gives a **Final Answer**.
- After a guess, the other players respond one at a time: show one matching item, or skip when they hold none. The round ends at the first shown item.
- A correct Final Answer wins. An incorrect one eliminates the player, and the last active player wins. An eliminated player still responds to guesses, through the engine.

## Layout

| Folder    | Contents                                                                       |
| --------- | ------------------------------------------------------------------------------ |
| `action/` | What a player does: see "Actions"                                              |
| `turn/`   | `turn-flow` (main turns of a match) and `sub-turn` (the responses to a guess)  |
| `config/` | `item-distribution`, and two configs that only test: isolated flows or matches |
| `shared/` | Item sets and partitions, random picks, validity checks                        |

`src/index.js` is the only entry. Tests in `test/` use the same folders.

## Actions

An action is one step a player takes, and it takes exactly one allowed **move**.

| Action            | Folder                      | Origin  | Move             | Requires next              |
| ----------------- | --------------------------- | ------- | ---------------- | -------------------------- |
| Guess             | `action/guess/`             | Main    | A list of items  | A response from each other |
| Final Answer      | `action/final-answer/`      | Main    | A list of items  | Nothing                    |
| Guessing response | `action/guessing-response/` | Chained | `Show` or `Skip` | Nothing                    |

A **main** action is picked by a player on their turn. A **chained** action is only asked for by another action.

### `action/action.js`: what every action shares

It never looks inside a move, so a new kind of action needs no change here. An action kind is `{ origin, requires }`, and an action is `{ kind, actorPosition }`.

| Function          | What it answers                                                         | Public |
| ----------------- | ----------------------------------------------------------------------- | ------ |
| `startMainAction` | The action a player picks; refuses chained kinds and eliminated players | Yes    |
| `requiredActions` | Which chained actions the other players must do                         | No     |
| `activeOrPassive` | Whether the actor has a choice                                          | No     |
| `moveSubmitter`   | Who submits the move: the actor, or the engine when eliminated          | No     |
| `automaticMove`   | The move the engine submits                                             | No     |

### `action/final-answer/`

The move must hold exactly the items of the Final Answer Set, in any order.

- `evaluateFinalAnswer(partition, answer)` returns `"Correct"` or `"Incorrect"`.
- `outcomeOfFinalAnswer(partition, answer)` returns `"Won"` or `"Lost"`.
- An answer that cannot be judged throws `InvalidFinalAnswer`: empty, repeated item, unknown item or a size that differs from the Final Answer Set. It eliminates nobody.
- Also exported: `FinalAnswerAction`, `FinalAnswerCorrectness`, `FinalAnswerOutcome`.

### `action/guess/`

A guess holds distinct global items, as many as the Final Answer Set. An invalid one throws `InvalidGuess`, and nobody is asked. The module never reads the hidden items.

- `guessOutcomeSeenBy(outcome, position)`: only the guesser and the player who showed know the shown item; everyone else gets `"Hidden"`.
- An outcome is `{ guesserPosition, guess, skippedBy, shownBy, shownItem }`; the last two are `null` when everyone skipped.
- Also exported: `GuessAction`, `Hidden`. Accepting a guess and building its outcome stay internal; a match or a round does both.

### `action/guessing-response/`

A response is `{ type: "Show", item }` or `{ type: "Skip" }`.

- `matchingItems(partition, position, guess)`: the guessed items that player holds.
- `allowedResponses(matching)`: one `Show` per match, or only `Skip`.
- `acceptResponse(partition, position, guess, response)` returns the response or throws `InvalidResponse`.
- Also exported: `ResponseType`.

```js
import {
  SubsetKind,
  allowedResponses,
  createSubset,
  matchingItems,
  outcomeOfFinalAnswer,
  partitionItemSet,
} from "mystery-game-engine";

const items = [1, 2, 3, 4, 5, 6];
const partition = partitionItemSet(items, [
  createSubset(items, SubsetKind.FinalAnswerSet, [1, 2]),
  createSubset(items, SubsetKind.PlayerSet, [3, 4], 1),
]);

outcomeOfFinalAnswer(partition, [2, 1]); // "Won"
allowedResponses(matchingItems(partition, 1, [1, 4])); // [{ type: "Show", item: 4 }]
```

## Writing a client

Install it from a sibling folder:

```json
{ "dependencies": { "mystery-game-engine": "file:../engine" } }
```

A client provides the input, the output and the randomness. The engine takes randomness as `randomInteger(low, high)`, both ends inclusive.

A whole match, with you at position 1:

1. Check the sizes with `validateSetSizes`, then `distributeItems` and `startMatch`.
2. While `isMatchOver(match)` is false, look at `match.subTurn`.
3. When it is `null`, `currentPlayer(match)` picks `{ kind, move }` for `playMainAction`.
4. Otherwise `currentResponder(match.subTurn)` picks a response for `respondToGuess`.
5. Show each player only `matchSeenBy(match, partition, position)`.

This one runs as it is. Your input replaces the two `choose…` functions:

```js
import {
  FinalAnswerAction,
  allowedResponses,
  currentPlayer,
  currentResponder,
  distributeItems,
  isMatchOver,
  matchSeenBy,
  matchingItems,
  playMainAction,
  randomOpponentAction,
  randomResponse,
  respondToGuess,
  startMatch,
  validateSetSizes,
} from "mystery-game-engine";

const randomInteger = (low, high) =>
  low + Math.floor(Math.random() * (high - low + 1));
const sizes = {
  globalSize: 10,
  playerCount: 3,
  finalAnswerSetSize: 2,
  playerSetSize: 2,
};

// Replace these two with your user's input.
const chooseMainAction = (view) => ({
  kind: FinalAnswerAction,
  move: view.globalItemSet.slice(0, view.finalAnswerSetSize),
});
const chooseResponse = (partition, guess) =>
  allowedResponses(matchingItems(partition, 1, guess))[0];

const check = validateSetSizes(sizes);
if (check.status === "Invalid") {
  throw new Error(check.reason);
}
const partition = distributeItems(sizes, randomInteger);
const match = startMatch(sizes.playerCount);

while (!isMatchOver(match)) {
  if (match.subTurn === null) {
    const isYou = currentPlayer(match).position === 1;
    const chosen = isYou
      ? chooseMainAction(matchSeenBy(match, partition, 1))
      : randomOpponentAction(
          partition.globalItemSet,
          sizes.finalAnswerSetSize,
          randomInteger,
        );
    playMainAction(match, partition, chosen, randomInteger);
  } else {
    const response =
      currentResponder(match.subTurn) === 1
        ? chooseResponse(partition, match.subTurn.guess)
        : randomResponse(match.subTurn, partition, randomInteger);
    respondToGuess(match, partition, response, randomInteger);
  }
}

console.log(matchSeenBy(match, partition, 1).players);
```

Things to know:

- `match` is changed in place.
- A refused move throws `InvalidMainAction`, `InvalidFinalAnswer`, `InvalidGuess` or `InvalidResponse`, each with a `reason`. Nothing has changed, so ask again.
- Any other `Error` is a broken precondition: a bug in the caller.
- `partition` holds every hidden set, so never send it to a player.
- `match.playedTurns` holds full outcomes; `matchSeenBy` hides what the viewer may not know.
- To respond to a single guess outside a match, use `startGuessingResponseRound`, `currentResponder`, `playGuessingResponseTurn`, `isGuessingResponseRoundOver` and `outcomeOfGuessingResponseRound`.
- `runScenario`, `runMatchScenario` and the `run…Scale` functions are for testing. Their client callbacks must answer at once, so they cannot wait for a user.

`client/` in this repository is a complete command line client.

## Tests

```sh
npm install
npm test
```

Lint, duplication and formatting run from the repository root (`npm run check`). Code rules are in `CLAUDE.md`.
