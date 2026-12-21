# mystery-game-client

A command line client and browser terminal to play and test [`mystery-game-engine`](../engine/README.md). It reads what you type, asks the engine and prints the answer. It holds no game rules: sizes, moves, outcomes and winners all come from the engine.

## Run it

Node 22 or later.

```sh
npm install                # also links ../engine
npm start                  # arrow-key menu
node bin/mystery.js shell  # typed commands
node bin/mystery.js help
npm run web                # browser terminal, http://localhost:4173
```

`--seed N` repeats the same random draws. `--debug` writes JSON lines to stderr, hidden sets included. In the menu, **Debug** in Settings does the same.

## What you can do

| Command                  | What it does                                                |
| ------------------------ | ----------------------------------------------------------- |
| `play-final-answer`      | Give your one Final Answer against random opponents         |
| `play-guessing-response` | Respond to a random guess, as player 2                      |
| `play-guess`             | Make one guess and see the responses, as player 1           |
| `play-match`             | Play a whole match, as player 1                             |
| `judge`                  | Judge one Final Answer against a set you give               |
| `respond`                | See, and check, how a player may respond to a guess         |
| `partition`              | Split a Global Item Set into subsets                        |
| `scenario`, `scale`      | Run automatic test scenarios, one or every size combination |

```sh
node bin/mystery.js play-match --players 3 --player-set 2 --seed 7
node bin/mystery.js judge --global 9 --correct 1,3,9 --final-answer 9,1,3
node bin/mystery.js respond --global 8 --held 3,4,5 --guessed 1,4 --show 4
```

## How it uses the action modules

The engine groups what a player does into three actions: [Final Answer, Guess and Guessing Response](../engine/README.md#actions). The client never imports those files. Every name below comes from `"mystery-game-engine"`.

One typed move always goes the same way:

```text
typed line  →  read (shared/round/read-items.js)  →  engine
                                                      ├─ accepted: format and print the result
                                                      └─ refused:  print error.reason and ask again
```

A refused move changes nothing in the engine, so asking again is safe. Any other error is not treated as a move: it is passed on.

### Final Answer

`final-answer/play-final-answer.js`, for `play-final-answer`:

1. `validateFinalAnswerConfig` checks the sizes; `buildGlobalItemSet`, `pickRandomItems`, `createSubset` and `partitionItemSet` set up the hidden set.
2. `startMatch`, then `playFinalAnswerTurn` with your items. `InvalidFinalAnswer` is shown and asked again.
3. Opponents answer with `pickRandomItems` until `isMatchOver`.

`final-answer/judge.js`, for `judge`, needs no match: `evaluateFinalAnswer` gives the verdict and `outcomeOfFinalAnswer` the outcome.

### Guess

`guess/play-guess.js`, for `play-guess`:

1. `distributeItems` gives every player a set.
2. `startMainAction(GuessAction, 1, false)`, then `startGuessingResponseRound` with your items. `InvalidGuess` is shown and asked again.
3. Each opponent: `currentResponder`, `randomResponse`, `playGuessingResponseTurn`, until `isGuessingResponseRoundOver`.
4. `outcomeOfGuessingResponseRound`, then `guessOutcomeSeenBy` for what you may know.

### Guessing Response

`guessing-response/play-guessing-response.js`, for `play-guessing-response`: the same round, with a random guess from player 1. When `currentResponder` is you, the line is read as an item or `skip` and given to `playGuessingResponseTurn`. `InvalidResponse` is shown and asked again. A `shownItem` of `Hidden` is never revealed.

`guessing-response/respond.js`, for `respond`, uses the rules without a round: `matchingItems`, `allowedResponses` and, with `--show` or `--skip`, `acceptResponse`.

### All actions together: a match

`play-match` uses the engine's `runMatchScenario`, which asks for your moves through two functions.

- `match/moves.js` reads `guess 1 2 3` as `{ kind: GuessAction, move }`, `answer 1 2 3` as `{ kind: FinalAnswerAction, move }`, and a response as an item or `skip`.
- Those functions cannot wait for typing, so `match/replay.js` runs the match again from the same seed with your moves so far, and stops at the first one you have not made.
- A refused move ends that run with a `reason`; `match/play-match.js` drops the move and asks again.
- `match/match-output.js` prints each finished turn, with `Hidden` for items you may not know.

A client that drives the turn functions itself does not need the replay: see [Writing a client](../engine/README.md#writing-a-client).

## Layout

| Path                     | Contents                                             |
| ------------------------ | ---------------------------------------------------- |
| `bin/mystery.js`         | Program entry                                        |
| `src/cli.js`             | Menu, shell or single command                        |
| `src/commands.js`        | Runs a command with its flow                         |
| `src/home-menu.js`       | The first menu                                       |
| `src/final-answer/`      | `play-final-answer`, `judge`, scenarios              |
| `src/guess/`             | `play-guess`                                         |
| `src/guessing-response/` | `play-guessing-response`, `respond`, scenarios       |
| `src/match/`             | `play-match`                                         |
| `src/item-collection/`   | `partition`                                          |
| `src/shared/`            | Terminal, menu, option reading, round helpers, texts |
| `src/texts.en.json`      | Every sentence the client shows                      |
| `web/`                   | The browser terminal                                 |

## Tests

```sh
npm test                         # unit tests
npx playwright install chromium  # once
npm run test:e2e                 # the CLI and the browser terminal
```

Detailed rules for contributors are in [`CLAUDE.md`](CLAUDE.md).
