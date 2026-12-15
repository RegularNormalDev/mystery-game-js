# client/CLAUDE.md

## Purpose

A command line client of the engine, to test it by hand and automatically. The prototype does not specify it, because its focus is the engine.

## Rules

- Use the engine **only through its package API**: `import { … } from "mystery-game-engine"`. Never import files from `engine/src/`; the engine's `exports` field blocks it anyway.
- Hold no game rules. Sizes, answers, outcomes and winners come from the engine. If a rule is missing, it belongs in the prototype first, then in `engine/`.
- Follow the code style, comments, tests and formatting rules of `engine/CLAUDE.md`.
- User-facing output is plain text on stdout. Debugging logs are structured JSON on stderr (`--debug`), and the web server logs JSON lines.

## Layout

| Path             | Contents                                                                                                                                                               |
| ---------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `bin/mystery.js` | CLI entry: one command, or the interactive shell when no command is given                                                                                              |
| `src/`           | `arguments`, `commands`, `play-*`, `*-commands` (one per flow), `answers`, `responses`, `combinations`, `output`, `random-source`, `debug-log`, `line-terminal`, `cli` |
| `web/`           | Browser terminal: `server.js` runs the CLI shell per WebSocket session, `index.html` shows it with xterm.js                                                            |
| `test/unit/`     | `node:test` unit tests for `src/`                                                                                                                                      |
| `test/e2e/`      | Playwright runner: `cli.spec.js` (the CLI as a process) and `web-terminal.spec.js` (the browser terminal)                                                              |

The engine is linked with `"mystery-game-engine": "file:../engine"`.

## Commands

```sh
npm install                     # also links ../engine
npm start                       # interactive shell: mystery>
node bin/mystery.js help
node bin/mystery.js play-final-answer --global 10 --final-answer-set 3 --players 4 --seed 7
node bin/mystery.js play-guessing-response --players 4 --player-set 2 --guess 3 --seed 7
node bin/mystery.js scenario --global 5 --final-answer-set 2 --players 3 --answer wrong --seed 7
node bin/mystery.js scenario --flow guessing-response --response skip --seed 7
node bin/mystery.js scale --global 2,5,10 --final-answer-set 1,3 --players 1,2,4 --seed 7
node bin/mystery.js scale --flow guessing-response --global 6,10 --player-set 1,4 --guess 2 --seed 7
npm run web                     # browser terminal on http://localhost:4173
```

- Words follow `prototype/vocabulary.md`.
- `--flow final-answer|guessing-response` chooses the flow of `scenario` and `scale`.
- `--response` (guessing response `scenario`, `scale`): `valid`, `skip`, `outside`. These only build inputs; the engine judges them.
- `--answer` (scenario, scale): `correct`, `wrong`, `short`, `empty`, `duplicate`. These only build inputs; the engine judges them.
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

| #   | Type                                                                                        | Expect                                                                                     |
| --- | ------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------ |
| M1  | `help`                                                                                      | The list of commands, with `play-final-answer` and `play-guessing-response`                |
| M2  | `scenario --answer correct --seed 7`                                                        | `Client (player 1): Winner` and one `Winner:` line                                         |
| M3  | `scenario --answer wrong --seed 7`                                                          | `Client (player 1): Eliminated` and one `Winner: player N` with N from 2 to 4              |
| M4  | `scenario --global 5 --final-answer-set 5`                                                  | `Reason: subset must be smaller than the global set`                                       |
| M5  | `scenario --global 1 --final-answer-set 1`                                                  | `Reason: global set must have at least 2 items`                                            |
| M6  | `scenario --players 1`                                                                      | `Reason: at least 2 players are needed`                                                    |
| M7  | `scenario --answer duplicate --seed 7`                                                      | `Reason: duplicate item`                                                                   |
| M8  | `scenario --answer empty --seed 7`                                                          | `Reason: empty answer`                                                                     |
| M9  | `scenario --answer short --seed 7`                                                          | `Reason: size differs from the Final Answer Set`                                           |
| M10 | `scale --global 2,5 --final-answer-set 1,4 --players 1,3 --seed 7`                          | 8 rows; the invalid ones keep their reason                                                 |
| M11 | `play-final-answer --seed 7`, then `1 1 2`, then `4 5 6`                                    | `Invalid final answer: duplicate item. Try again.`, then exactly one `Winner:` line        |
| M12 | `play-final-answer --seed 21`, any 3 numbers; read `Final Answer Set`; run it again with it | `Player 1 answers …: Winner` and `Winner: player 1`                                        |
| M13 | `play-guessing-response --seed 7`, then `skip`, then `1`                                    | `Invalid response: a matching item must be shown. Try again.`, then `Shown: 1 by player 1` |
| M14 | `scenario --flow guessing-response --response skip --seed 7`                                | `Reason: a matching item must be shown`                                                    |
| M15 | `jump`                                                                                      | `Error: unknown command "jump": type help for the commands`, and the prompt returns        |
