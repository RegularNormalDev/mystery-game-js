# client/CLAUDE.md

## Purpose

A command line client of the engine, to test it by hand and automatically. The prototype does not specify it, because its focus is the engine.

## Rules

- Use the engine **only through its package API**: `import { … } from "mystery-game-engine"`. Never import files from `engine/src/`; the engine's `exports` field blocks it anyway.
- Hold no game rules. Sizes, answers, outcomes and winners come from the engine. If a rule is missing, it belongs in the prototype first, then in `engine/`.
- Follow the code style, comments, tests and formatting rules of `engine/CLAUDE.md`.
- User-facing output is plain text on stdout. Debugging logs are structured JSON on stderr (`--debug`), and the web server logs JSON lines.

## Layout

| Path             | Contents                                                                                                                                                                           |
| ---------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `bin/mystery.js` | CLI entry: one command, or the interactive shell when no command is given                                                                                                          |
| `src/`           | `arguments`, `commands`, `play`, `judge`, `answers`, `output`, `random-source`, `debug-log`, `line-terminal`, `cli`                                                                |
| `web/`           | Browser terminal: `server.js` runs the CLI shell per WebSocket session, `index.html` shows it with xterm.js                                                                        |
| `test/unit/`     | `node:test` unit tests for `src/`                                                                                                                                                  |
| `test/e2e/`      | Playwright runner: `cli.spec.js` (the CLI as a process), `web-terminal.spec.js` (the browser terminal) and `final-answer.spec.js` (final-answer evidence, one screenshot per case) |

The engine is linked with `"mystery-game-engine": "file:../engine"`.

## Commands

```sh
npm install                     # also links ../engine
npm start                       # interactive shell: mystery>
node bin/mystery.js help
node bin/mystery.js play --global 10 --subset 3 --players 4 --seed 7
node bin/mystery.js scenario --global 5 --subset 2 --players 3 --answer wrong --seed 7
node bin/mystery.js scale --global 2,5,10 --subset 1,3 --players 1,2,4 --seed 7
node bin/mystery.js judge --correct 1,3,9 --final-answer 9,1,3
npm run web                     # browser terminal on http://localhost:4173
```

- `--answer` (scenario, scale): `correct`, `wrong`, `short`, `empty`, `duplicate`. These only build inputs; the engine judges them.
- `judge` prints the engine's verdict and outcome for one final answer, its reason for an invalid answer, or the failed precondition (exit code 1). Write the empty list as `[]`.
- `--seed N` repeats the random draws. Automated tests always pass a seed.
- `--debug` writes JSON debug lines to stderr.
- A usage error exits with code 2. In the shell it is printed and the shell stays open.

## Tests

| Layer          | Command            | What it covers                                                      |
| -------------- | ------------------ | ------------------------------------------------------------------- |
| Unit           | `npm test`         | Every function in `src/`                                            |
| End to end     | `npm run test:e2e` | The CLI as a process, and the same CLI through the browser terminal |
| Playwright MCP | See below          | Claude drives the browser terminal and checks the results           |

Before the first end-to-end run: `npx playwright install chromium`.

`npm run test:e2e` is the source of truth for CI and before every pull request. The MCP run complements it; it never replaces it.

## Automated tests with Playwright MCP

The `playwright` MCP server is defined in the repository root `.mcp.json` (Claude Code loads project MCP servers from the folder it starts in, so start it at the repository root):

```json
{
  "mcpServers": {
    "playwright": { "command": "npx", "args": ["@playwright/mcp@0.0.87"] }
  }
}
```

Keep the version pinned. Upgrade it on purpose, in its own commit.

### Procedure

1. Start the browser terminal in the background: `cd client && npm run web`. Wait for the `server.ready` JSON line.
2. `browser_navigate` to `http://localhost:4173`. If the browser is missing, call `browser_install` first.
3. Wait until the page shows `mystery> ` (`browser_wait_for` with that text).
4. For each flow below: click the terminal, `browser_type` the command, `browser_press_key` `Enter`, then `browser_wait_for` the expected text and read the result with `browser_snapshot`. The `Terminal transcript` element holds the full plain-text output.
5. Report each flow as pass or fail, with the text that did not match.
6. Stop the server you started, by its process id.

### Flows

| #   | Type                                                                                           | Expect                                                                              |
| --- | ---------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------- |
| M1  | `help`                                                                                         | The list of commands (`play`, `scenario`, `scale`)                                  |
| M2  | `scenario --answer correct --seed 7`                                                           | `Client (player 1): Winner` and one `Winner:` line                                  |
| M3  | `scenario --answer wrong --seed 7`                                                             | `Client (player 1): Eliminated` and one `Winner: player N` with N from 2 to 4       |
| M4  | `scenario --global 5 --subset 5`                                                               | `Reason: subset must be smaller than the global set`                                |
| M5  | `scenario --global 1 --subset 1`                                                               | `Reason: global set must have at least 2 items`                                     |
| M6  | `scenario --players 1`                                                                         | `Reason: at least 2 players are needed`                                             |
| M7  | `scenario --answer duplicate --seed 7`                                                         | `Reason: duplicate item`                                                            |
| M8  | `scenario --answer empty --seed 7`                                                             | `Reason: empty answer`                                                              |
| M9  | `scenario --answer short --seed 7`                                                             | `Reason: size differs from the correct collection`                                  |
| M10 | `scale --global 2,5 --subset 1,4 --players 1,3 --seed 7`                                       | 8 rows; the invalid ones keep their reason                                          |
| M11 | `play --seed 7`, then `1 1 2`, then `4 5 6`                                                    | `Invalid answer: duplicate item. Try again.`, then exactly one `Winner:` line       |
| M12 | `play --seed 21`, any 3 numbers; read `Correct collection`; run `play --seed 21` again with it | `Player 1 answers …: Winner` and `Winner: player 1`                                 |
| M13 | `jump`                                                                                         | `Error: unknown command "jump": type help for the commands`, and the prompt returns |
| M14 | `judge --correct 1,3,9 --final-answer 9,1,3`                                                   | `Verdict: Correct` and `Outcome: Won`                                               |
| M15 | `judge --correct 1,3,9 --final-answer []`                                                      | `Invalid answer: empty answer`, and no `Verdict` or `Outcome` line                  |
| M16 | `judge --correct 1,1,3 --final-answer 1,3,9`                                                   | `Precondition failed: the correct collection must not contain duplicates`           |
