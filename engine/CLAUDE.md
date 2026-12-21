# engine/CLAUDE.md

## Context

The core of the mystery game, in plain JavaScript (no TypeScript, since the code base is small), on Node 22 with ES modules. The domain has no I/O, UI or logging. The root `CLAUDE.md` sets the build order and git flow.

## Modules

One module per prototype module, with the same name. Read `prototype/vocabulary.md` before naming anything. Each file appears only when its interaction introduces it.

| Module                      | Source (in `src/`)                              | Tests (in `test/`)                                   | Introduced in             |
| --------------------------- | ----------------------------------------------- | ---------------------------------------------------- | ------------------------- |
| `final-answer`              | `action/final-answer/final-answer.js`           | `action/final-answer/final-answer.test.js`           | Delivery 1, interaction 1 |
| `randomness`                | `shared/randomness.js`                          | `shared/randomness.test.js`                          | Delivery 1, interaction 2 |
| `turn: turn-flow`           | `turn/turn-flow.js`                             | `turn/turn-flow.test.js`                             | Delivery 1, interaction 3 |
| `turn: sub-turn`            | `turn/sub-turn.js`                              | `turn/sub-turn.test.js`                              | Delivery 3, interaction 4 |
| `config: isolated-config`   | `config/isolated-config/*.js`                   | `config/isolated-config/*.test.js`                   | Delivery 1, interaction 4 |
| `config: connected-config`  | `config/connected-config.js`                    | `config/connected-config.test.js`                    | Delivery 3, interaction 4 |
| `config: item-distribution` | `config/item-distribution.js`                   | `config/item-distribution.test.js`                   | Delivery 3, interaction 4 |
| `item-collection`           | `shared/item-collection.js`                     | `shared/item-collection.test.js`                     | Delivery 2, interaction 1 |
| `guessing-response`         | `action/guessing-response/guessing-response.js` | `action/guessing-response/guessing-response.test.js` | Delivery 2, interaction 2 |
| `action`                    | `action/action.js`                              | `action/action.test.js`                              | Delivery 3, interaction 1 |
| `guess`                     | `action/guess/guess.js`                         | `action/guess/guess.test.js`                         | Delivery 3, interaction 2 |

## Folders

`src/` and `test/` use the same folders. `src/index.js`, the public entry, stays at the top.

| Folder                      | What goes in it                                                                                |
| --------------------------- | ---------------------------------------------------------------------------------------------- |
| `action/`                   | `action`: what every action shares. One folder per kind of action inside it                    |
| `action/final-answer/`      | Only the Final Answer                                                                          |
| `action/guess/`             | Only the guess                                                                                 |
| `action/guessing-response/` | Only the guessing response                                                                     |
| `turn/`                     | The rules of turns: `turn-flow` (main turns of a match) and `sub-turn` (responses to a guess)  |
| `config/`                   | `item-distribution`, and the two configs, which are only for testing and do not use each other |
| `config/isolated-config/`   | Only the isolated config                                                                       |
| `shared/`                   | What several modules use                                                                       |

A folder under `action/` imports `action.js`, `shared/` and other action folders, never `turn/` or `config/`.

Test helpers live in `test/support/`.

Code that several modules need lives in a small file named after its domain concept, such as `src/shared/verdict.js`.

## Public API

The engine is a Node library named `mystery-game-engine`. Its only entry is `src/index.js`, set in the `exports` field of `package.json`, so clients cannot import internal files.

- Clients (such as `client/`) import from `"mystery-game-engine"` only.
- `src/index.js` re-exports what a client needs. Helpers used only inside the engine (`advanceTurn`, `outcomeForRemainingPlayers`) stay internal. `isInvalid` from `verdict` is public, so a client can tell that the engine rejected an input without borrowing the status words of scenarios.
- `randomOpponentAction` (from `connected-config`) and `randomResponse` are exported so a client can drive the turn functions itself against random opponents.
- Adding or removing an export is a deliberate API change: update `test/index.test.js` in the same commit.

## From pseudocode to JavaScript

- Keep the pseudocode's names, in camelCase for functions and PascalCase for records and errors.
- `InvalidFinalAnswer`, `InvalidGuess`, `InvalidResponse` and `InvalidMainAction` are `Error` subclasses with a `reason` property.
- An `assert` precondition throws an `Error`.
- Randomness is injected as `randomInteger(low, high)`, with both ends inclusive.

## Code style

- Functions: 4-20 lines. Split if longer.
- Files: under 500 lines. Split by responsibility.
- One thing per function, one responsibility per module (SRP).
- Names: specific and unique. Avoid `data`, `handler`, `Manager`. Prefer names that return <5 grep hits in the codebase.
- Types: explicit, with JSDoc on every exported function and record. No `any`, no untyped `Object`, no untyped functions.
- No code duplication. Extract shared logic into a function or module.
- Early returns over nested ifs. Max 2 levels of indentation.
- Exception messages include the offending value and the expected shape, and keep the reason text of the pseudocode.

## Comments

- Keep your own comments. Don't strip them on refactor: they carry intent and provenance.
- Write WHY, not WHAT. Skip `// increment counter` above `i++`.
- Docstrings on public functions: intent plus one usage example.
- Reference issue numbers or commit SHAs when a line exists because of a specific bug or upstream constraint.

## Tests

- Tests run with a single command, from `engine/`: `npm test` (the built-in `node:test` runner).
- Write the tests from the given / when / then table first, and start each test name with its case ID (`T1`, `W3`, `F6`).
- Group tests by kind, as the prototype does: game results, invalid input (`I`: an expected error or `Invalid` return) and precondition failures (`P`: an `assert` fails).
- Every new function gets a test. Bug fixes get a regression test.
- Mock external I/O (API, DB, filesystem) with named fake classes, not inline stubs.
- Tests are F.I.R.S.T: fast, independent, repeatable, self-validating, timely.

## Dependencies

- Inject dependencies through a parameter or constructor, not a global or an import. Domain modules may import each other where the pseudocode calls them.
- Wrap third-party libraries behind a thin interface owned by this project.

## Structure

- Follow the plain Node package layout: `src/` and `test/`, grouped as in "Folders".
- Prefer small focused modules over god files.

## Formatting

- Use `prettier`. Don't discuss style beyond that.
- The size, nesting and duplication rules above are enforced by ESLint and jscpd from the repository root, on every commit. See "Quality checks" in the root `CLAUDE.md`.

## Logging

- The domain does not log. Where logging is needed for debugging or observability, use structured JSON.
- Plain text only for user-facing CLI output.
