# CLAUDE.md

## Project purpose

This repository implements, in JavaScript, the game specified as pseudocode in `prototype/`.

## Layout

| Folder                                                                                                 | Contents                                                                                                                                | Rules                       |
| ------------------------------------------------------------------------------------------------------ | --------------------------------------------------------------------------------------------------------------------------------------- | --------------------------- |
| `prototype/`                                                                                           | The specification (git submodule)                                                                                                       | Read-only                   |
| `engine/`                                                                                              | The game, as the Node library `mystery-game-engine`. All game rules live here.                                                          | `engine/CLAUDE.md`          |
| `client/`                                                                                              | CLI and browser terminal to test the engine by hand and with Playwright (runner and MCP). Uses the engine only through its package API. | `client/CLAUDE.md`          |
| `.mcp.json`                                                                                            | The Playwright MCP server used by the client's automated tests                                                                          | `client/CLAUDE.md`          |
| `package.json`, `eslint.config.js`, `.jscpd.json`, `.prettierignore`, `.husky/`, `review/`, `scripts/` | Repository tooling only: lint, duplication, formatting and git hooks for `engine/` and `client/`                                        | This file, "Quality checks" |

## The prototype

- `prototype/` is a git submodule of `RegularNormalDev/engine-game-vibe-pseudocoding` that follows its `delivery3` branch (see `.gitmodules`). Treat it as read-only: never edit files in it or move it by hand. A GitHub Action keeps it up to date.
- The pseudocode is the source of truth. If a rule must change, it changes in the prototype repository first.
- `prototype/CLAUDE.md` applies to the prototype repository only. Its rule against creating source code does not apply here.

## Build order

Implement a delivery one interaction at a time, in order. Start only when the user asks for it.

- Before writing code, read `prototype/deliverableN/interactionM/intent.md` and its module files.
- Follow that interaction as written, even when a later one changes the rule. For example, the `Player` subset kind of delivery 2, interaction 1 is renamed to `PlayerSet` in interaction 4.
- Name things as `prototype/vocabulary.md` says; interaction 5 of delivery 2 renamed earlier names to match it.
- Do not build ahead for later interactions (YAGNI).
- Turn each module's given / when / then test cases into tests.
- Deliveries 1 and 2 are finished. Delivery 3 starts from the output of delivery 2; its specification is `prototype/deliverable3/`.

## Engineering principles

- **Clean Code**: meaningful names, small single-purpose functions, no duplication, clear control flow.
- **TDD**: write the test for a behaviour before the behaviour.
- **DDD**: use the prototype's ubiquitous language, and keep the domain separate from I/O and presentation.
- **XP**: small steps, the simplest design that passes the tests, refactor when the design shows friction.

## Quality checks

Run `npm install` once at the repository root: it installs the tools and the git hooks (Husky).

| When         | What runs                                                                                | Fails on                                            |
| ------------ | ---------------------------------------------------------------------------------------- | --------------------------------------------------- |
| `git commit` | `lint-staged`: prettier, then ESLint on the staged files                                 | Any ESLint error or warning                         |
| `git commit` | `npm run duplicates` (jscpd) on the whole code base                                      | Any clone of 50 tokens or 5 lines                   |
| `git commit` | `npm test`: engine and client unit tests                                                 | Any failing test                                    |
| `git push`   | `npm run test:e2e`: Playwright, CLI and browser terminal                                 | Any failing test                                    |
| Pull request | GitHub Actions `CI`: the same checks, unit tests with coverage, and the end-to-end tests | Any failure; the result is posted as one PR comment |

- `npm run check` runs the commit checks on the whole repository: formatting, lint, duplication, unit tests.
- ESLint enforces the code style limits of `engine/CLAUDE.md` (functions up to 20 lines, files under 500 lines, depth 2, complexity 6, cognitive complexity 10), sonarjs code smells, and JSDoc on exported functions.
- Fix a finding instead of silencing it. A real false positive gets a one-line `eslint-disable-next-line` with the reason.
- Never bypass the hooks with `--no-verify`. If a hook cannot run, say why and ask the user.
- CI (`.github/workflows/ci.yml`) is the gate; the hooks are the early warning. The `Report` job keeps one comment per pull request up to date (`scripts/ci-report.js`), and the Playwright HTML report with the screenshots of the item-collection, final-answer and guessing-response evidence is a run artifact.
- Tool versions are pinned. Upgrade them on purpose, in their own commit.

## Delivery review

An independent reviewer, another AI agent started as a new process every time, checks the delivery against the prototype for correctness, completeness and coherence. The user runs it; no hook does.

- `npm run review:evidence` collects facts, with no AI: which prototype cases no test names, banned vocabulary words, spec names against engine names, and the results of every check. It writes `results/review-evidence.json`. `--skip-e2e` leaves the end-to-end tests out.
- `npm run review` collects the evidence if it is not fresh, then asks the reviewer, and saves `results/review.md`. The script stamps the report with a fingerprint of the code, and rejects a report whose reviewer changed a file.
- `npm run review:status` says whether the report is missing, stale (the code changed after it), invalid, or fresh with its verdict and open questions. Its exit code is 0 only for a fresh report that approves with no open question.
- The reviewer is a setting, `review/reviewer.json`, not tied to one tool. Its instructions are `review/reviewer-prompt.md`; the cases and scan folders are in `review/modules.json`. The human's answers to its questions go in `review/decisions.md`, so it does not ask them again.
- `results/review.md` is not committed.

When the user asks to commit, to open a pull request, or to approve one, run `npm run review:status` first:

- Missing, stale or invalid: stop and tell the user to run `npm run review`. Do not run the reviewer unasked.
- Fresh with open questions or "Changes needed": tell the user what they are, and do not commit until they decide.
- Fresh and ready: go on. When opening a pull request, paste the report into its description.

## Git flow

- `main` holds releases. `develop` integrates finished work.
- Each feature has its own branch from `develop`. Delivery 1 used one branch per interaction; deliveries 2 and 3 are each built whole on one branch, with a commit per interaction.

| Delivery 1    | Branch                      |
| ------------- | --------------------------- |
| 1             | `feature/final-answer`      |
| 2             | `feature/randomness`        |
| 3             | `feature/turn-flow`         |
| 4             | `feature/config`            |
| 5 (bug fixes) | `bugfix/single-winner`      |
| Client        | `feature/client`            |
| Delivery 2    | `feature/guessing-response` |
| Delivery 3    | `feature/delivery3`         |
| Quality tools | `feature/quality-gates`     |
| CI            | `feature/ci-report`         |

- Push the branch and open a pull request into `develop`. The user merges it; never merge it yourself.
- Before creating a feature branch, merge `origin/main` into `develop`: the `update-prototype` workflow commits to `main` daily.
