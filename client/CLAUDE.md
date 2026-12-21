# client/CLAUDE.md

## Purpose

A command line client of the engine, to test it by hand and automatically. The prototype does not specify it, because its focus is the engine.

## Rules

- Use the engine **only through its package API**: `import { … } from "mystery-game-engine"`. Never import files from `engine/src/`; the engine's `exports` field blocks it anyway.
- Hold no game rules. Sizes, answers, outcomes and winners come from the engine. If a rule is missing, it belongs in the prototype first, then in `engine/`.
- Follow the code style, comments, tests and formatting rules of `engine/CLAUDE.md`.
- User-facing output is plain text on stdout. Debugging logs are structured JSON on stderr (`--debug`), and the web server logs JSON lines.

## Layout

| Path             | Contents                                                                                                                                                                                                                                                                                                                                                                      |
| ---------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `bin/mystery.js` | CLI entry: one command, the arrow-key menu, or the typed shell (see "Entry")                                                                                                                                                                                                                                                                                                  |
| `src/`           | Client code, grouped by flow like `engine/src/`: see "Source folders" below                                                                                                                                                                                                                                                                                                   |
| `web/`           | Browser terminal: `server.js` runs the CLI per WebSocket session (`/` the menu, `/?mode=shell` the typed shell), `index.html` shows it with xterm.js and sends raw keys                                                                                                                                                                                                       |
| `test/unit/`     | `node:test` unit tests for `src/`, in the same folders as `src/`. Helpers live in `test/support/`                                                                                                                                                                                                                                                                             |
| `test/e2e/`      | Playwright runner: `cli.spec.js` (the CLI as a process), `web-server.spec.js` (the web server, on its own port) and `web-terminal.spec.js` (the browser terminal) and `item-collection.spec.js`, `final-answer.spec.js` and `guessing-response.spec.js` (one file per module: the prototype's cases as evidence with one screenshot each, and that module's own client flows) |

The engine is linked with `"mystery-game-engine": "file:../engine"`.

## Source folders

`src/` and `test/unit/` use the same folders. `src/cli.js` (the entry that wires the CLI), `src/commands.js` (runs a command with its flow) and `src/home-menu.js` (the menu a person sees first) stay at the top.

A file name is unique in `src/` and says what the file holds, so it is clear without its folder: `match-screen.js`, not `match/settings.js`. A unit test fails on a repeated name.

| Folder                 | What goes in it                                                                                                                                                                |
| ---------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| `item-collection/`     | Only the item collection command: `partition`                                                                                                                                  |
| `final-answer/`        | Only the final answer flow: `final-answer-commands`, `play-final-answer`, `judge`, `answers`, `final-answer-output`, `final-answer-screen` (its menu screen)                   |
| `guessing-response/`   | Only the guessing response flow: `guessing-response-commands`, `play-guessing-response`, `responses`, `guessing-response-output`, `guessing-response-screen` (its menu screen) |
| `guess/`               | Only the guess flow: `play-guess`, `guess-screen` (its menu screen)                                                                                                            |
| `match/`               | Only the whole match: `play-match`, `replay`, `moves`, `match-output`, `match-screen` (its menu screen)                                                                        |
| `shared/`              | General helpers several flows use: `texts`, `formatting` (`formatItems`, `table`), `debug-log`, `random-source`, `own-value`                                                   |
| `shared/terminal/`     | Input and output devices: `key-reader`, `key-queue`, `key-terminal`, `line-terminal`                                                                                           |
| `shared/menu/`         | The arrow-key screens: `menu-widget`, `flow-screen`                                                                                                                            |
| `shared/command-line/` | Reading typed options: `arguments`, `combinations`                                                                                                                             |
| `shared/round/`        | Playing a round: `guess-round` (sizes, settings and results of the flows with a guess), `read-items`                                                                           |

Code for one flow goes in that flow's folder. Only code several flows use goes in `shared/`, which never imports from a flow folder.

## Texts

Every sentence the client shows (menus, hints, help, banners, round output, usage errors, table headers) is in `src/texts.en.json`, so the wording and the vocabulary are read in one place. Code asks for a text by key: `text("finalAnswer.winner", { position: 2 })` from `src/shared/texts.js`.

- A text is a string, or a list of lines. `{name}` is filled from the values; a missing key or value throws.
- The domain terms are in the `vocabulary` group (Global Item Set, Final Answer Set, Player Set, Remaining Item Set, ...). A text writes `{vocabulary.playerSet}` instead of the words.
- Not in the file: the engine's reasons (they come from the engine), option and command names, debug event names, and the static header of `web/index.html`.
- `test/unit/shared/texts.test.js` fails on an unused key, a key the code asks for but the file lacks, and a sentence of the file written again in `src/`.
- To change a word, change it in the file. The unit and end-to-end tests assert the wording, so a change shows up there too.

## Commands

```sh
npm install                     # also links ../engine
npm start                       # in a terminal: the arrow-key menu
node bin/mystery.js shell       # typed commands: mystery>
node bin/mystery.js menu        # the menu, also when stdin is a pipe
node bin/mystery.js help
node bin/mystery.js play-final-answer --global 10 --final-answer-set 3 --players 4 --seed 7
node bin/mystery.js play-guessing-response --players 4 --player-set 1 --final-answer-set 3 --seed 7
node bin/mystery.js play-guess --players 4 --player-set 1 --final-answer-set 3 --seed 7
node bin/mystery.js play-match --players 3 --player-set 2 --seed 7
node bin/mystery.js scenario --global 5 --final-answer-set 2 --players 3 --answer incorrect --seed 7
node bin/mystery.js scenario --flow guessing-response --response skip --seed 7
node bin/mystery.js scale --global 2,5,10 --final-answer-set 1,3 --players 1,2,4 --seed 7
node bin/mystery.js scale --flow guessing-response --global 6,10 --player-set 1,4 --final-answer-set 2 --seed 7
node bin/mystery.js judge --global 9 --correct 1,3,9 --final-answer 9,1,3
node bin/mystery.js partition --global 5 --subsets final-answer-set:1/player-set@1:2,3 --find player-set@1
node bin/mystery.js respond --global 8 --correct 1,2 --held 3,4,5 --others 6 --guessed 1,4 --show 4
npm run web                     # browser terminal on http://localhost:4173
```

- Words follow `prototype/vocabulary.md`.
- In the guessing response flow player 1 guesses at random and the client is player 2. The guess has `--final-answer-set` items. In `play-guessing-response` an item another player shows stays hidden.
- In `play-guess` you are player 1 and guess; the others respond at random, and you see what is shown. An invalid guess is asked again.
- `play-match` plays a whole match with the engine's `connected-config`: you are player 1 and type `guess 1 2 3` or `answer 1 2 3`, or a response. `runMatchScenario` cannot wait for typing, so `match/replay.js` runs the match again from the same seed for every move.
- `--flow final-answer|guessing-response` chooses the flow of `scenario` and `scale`.
- `--response` (guessing response `scenario`, `scale`): `valid`, `skip`, `outside`. These only build inputs; the engine judges them.
- `--answer` (scenario, scale): `correct`, `incorrect`, `short`, `empty`, `duplicate`. These only build inputs; the engine judges them.
- `judge` builds a Global Item Set (`--global`, default 10) whose Final Answer Set is `--correct`, then prints the engine's verdict and outcome for `--final-answer`, its reason for an invalid answer (`Invalid answer: …`), or why it cannot judge (`Cannot judge: …`, `Precondition failed: …`, exit code 1). Write the empty list as `[]`.
- `respond` is `judge` for the guessing response: player 1 holds `--held`, the optional `--others` is player 2's Player Set and `--correct` the Final Answer Set. It prints the matching items and the allowed responses for `--guessed`, and with `--show N` or `--skip` whether the engine accepts that response. The engine does not check the guess here (`guess` does, and `respond` does not use it). Refusals print `Invalid response: …`; sets the engine rejects print `Cannot respond: …` (exit code 1).
- `partition` is `judge` for item collection: `--subsets` lists subsets written `kind[@owner]:items` and joined by `/` (kinds `final-answer-set`, `player-set`, `remaining`, or any other name; `none` for no subset). Each is made with `createSubset`, then partitioned. It prints the subsets and the Remaining Item Set, and with `--find kind[@owner]` the subset `findSubset` returns. `--raw` hands the subsets to `partitionItemSet` unchecked, as a record built by hand. Refusals print `Invalid subset: …` or `Invalid partition: …`; a Global Item Set that breaks its precondition prints `Precondition failed: …` (exit code 1).
- `respond --responder N` says which player responds (default 1; player 1 holds `--held`, player 2 `--others`). A position that holds no Player Set breaks the engine's precondition: `Precondition failed: …`, exit code 1.
- `partition --items 1,1,2` gives the engine the Global Item Set as written, instead of one built from `--global`, so a set the client would never build (a duplicate, one item) reaches the engine's own check.
- `--seed N` repeats the random draws. Automated tests always pass a seed.
- `--debug` writes JSON debug lines to stderr.
- `--keys` reads raw keys from stdin, as the browser terminal sends them (`shell --keys`). `menu` always reads keys.
- A usage error exits with code 2. In the shell it is printed and the shell stays open. `exit` and `quit` leave the program.

## Entry

| Started as                       | What runs                                                          |
| -------------------------------- | ------------------------------------------------------------------ |
| `mystery <command> …`            | One command, then exit with its code. This is the automation path. |
| `mystery` in a terminal          | The arrow-key menu                                                 |
| `mystery` on a pipe              | The typed shell (`mystery> `), line by line                        |
| `mystery menu`                   | The menu, reading raw keys (a terminal in raw mode, or a pipe)     |
| `mystery shell` / `shell --keys` | The typed shell; with `--keys` the CLI echoes and edits the line   |

The menu is for a person: intro text, then **Play final answer**, **Play guessing response**, **Play guess**, **Play match**, **Command line** and **Exit**. Each flow has **Play** (defaults) and **Settings**. In Settings: Up/Down choose a setting, Left/Right change it by 1, digits type a value, Esc goes back. **Debug** (off by default) is switched with Left/Right; on, the round also writes the `--debug` JSON lines, which include the hidden sets, and `Repeat:` ends with `--debug`. Any value is allowed, so an invalid size reaches the engine and shows its reason. A round started from the menu prints `Repeat: mystery <command> … --seed N`, the command that plays the same round without the menu. Words mean one thing everywhere. **Exit** leaves the program: the Exit item of the home menu, `exit` and `quit` in the typed shell (also when it was opened from the menu), and Ctrl+C. **Back** goes up one screen and names where: "Back to main menu", "Back to Play final answer"; Esc does the same (on the home menu it exits). In the typed shell opened from the menu, `back` returns to the menu.

The menu holds no rules: it calls the same `play-*` functions as the commands.

## Tests

| Layer          | Command            | What it covers                                                      |
| -------------- | ------------------ | ------------------------------------------------------------------- |
| Unit           | `npm test`         | Every function in `src/`                                            |
| End to end     | `npm run test:e2e` | The CLI as a process, and the same CLI through the browser terminal |
| Playwright MCP | See below          | Claude drives the browser terminal and checks the results           |

Before the first end-to-end run: `npx playwright install chromium`.

Each of the three modules that have client evidence has its own Playwright file, and the PR report shows a section per module, ahead of the generic tables: `item-collection.spec.js` (T1 to P2 as `partition` commands), `final-answer.spec.js` (as `judge` commands) and `guessing-response.spec.js` (as `respond` commands). `evidence.js` holds what these files share. `cli.spec.js` and `web-terminal.spec.js` hold only what is shared by both modules.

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
2. `browser_navigate` to `http://localhost:4173/?mode=shell` (the typed shell; plain `http://localhost:4173` is the arrow-key menu, see M16 to M18). If the browser is missing, call `browser_install` first.
3. Wait until the page shows `mystery> ` (`browser_wait_for` with that text).
4. For each flow below: click the terminal, `browser_type` the command, `browser_press_key` `Enter`, then `browser_wait_for` the expected text and read the result with `browser_snapshot`. The `Terminal transcript` element holds the full plain-text output.
5. Report each flow as pass or fail, with the text that did not match.
6. Stop the server you started, by its process id.

### Flows

| #   | Type                                                                                                                                                             | Expect                                                                                      |
| --- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------- |
| M1  | `help`                                                                                                                                                           | The list of commands, with `play-final-answer`, `play-guessing-response` and `play-guess`   |
| M2  | `scenario --answer correct --seed 7`                                                                                                                             | `Client (player 1): Winner` and one `Winner:` line                                          |
| M3  | `scenario --answer incorrect --seed 7`                                                                                                                           | `Client (player 1): Eliminated` and one `Winner: player N` with N from 2 to 4               |
| M4  | `scenario --global 5 --final-answer-set 5`                                                                                                                       | `Reason: subset must be smaller than the global item set`                                   |
| M5  | `scenario --global 2 --final-answer-set 1`                                                                                                                       | `Reason: global item set must have at least 3 items`                                        |
| M6  | `scenario --players 1`                                                                                                                                           | `Reason: at least 2 players are needed`                                                     |
| M7  | `scenario --answer duplicate --seed 7`                                                                                                                           | `Reason: duplicate item`                                                                    |
| M8  | `scenario --answer empty --seed 7`                                                                                                                               | `Reason: empty answer`                                                                      |
| M9  | `scenario --answer short --seed 7`                                                                                                                               | `Reason: size differs from the Final Answer Set`                                            |
| M10 | `scale --global 3,5 --final-answer-set 1,4 --players 1,3 --seed 7`                                                                                               | 8 rows; the invalid ones keep their reason                                                  |
| M11 | `play-final-answer --seed 7`, then `1 1 2`, then `4 5 6`                                                                                                         | `Invalid final answer: duplicate item. Try again.`, then exactly one `Winner:` line         |
| M12 | `play-final-answer --seed 21`, any 3 numbers; read `Final Answer Set`; run it again with it                                                                      | `Player 1 answers …: Winner` and `Winner: player 1`                                         |
| M13 | `play-guessing-response --seed 4`, then `skip`, then `3`                                                                                                         | `Invalid response: a matching item must be shown. Try again.`, then `Shown: 3 by player 2`  |
| M14 | `scenario --flow guessing-response --response skip --seed 4`                                                                                                     | `Reason: a matching item must be shown`                                                     |
| M15 | `jump`                                                                                                                                                           | `Error: unknown command "jump": type help for the commands`, and the prompt returns         |
| M16 | Menu (open `http://localhost:4173`): wait for `What do you want to try?`, click the terminal, `browser_press_key` `Enter` twice, `browser_type` `4 5 6`, `Enter` | `Your final answer`, one `Winner:` line, and `Repeat: mystery play-final-answer`            |
| M17 | Menu: `ArrowDown`, `Enter`, `ArrowDown`, `Enter` (Settings of guessing response), `ArrowDown` three times, `ArrowRight`                                          | `> Player Set  < 2 >`; `Escape` shows `Player Set 2` in the summary                         |
| M18 | Menu: `Enter`, `ArrowDown`, `Enter`, `ArrowDown` twice, `browser_type` `1`, `Escape`, `Enter`                                                                    | `Cannot play: at least 2 players are needed`                                                |
| M19 | `judge --global 9 --correct 1,3,9 --final-answer 9,1,3`                                                                                                          | `Verdict: Correct` and `Outcome: Won`                                                       |
| M20 | `judge --global 9 --correct 1,3,9 --final-answer []`                                                                                                             | `Invalid answer: empty answer`, and no `Verdict` or `Outcome` line                          |
| M21 | `judge --correct 1,1,3 --final-answer 1,3,9`                                                                                                                     | `Cannot judge: duplicate item` (exit code 1)                                                |
| M22 | `respond --global 8 --held 3,4,5 --guessed 3,4,7`                                                                                                                | `Matching items: 3 4` and `Allowed responses: Show 3, Show 4`                               |
| M23 | `respond --global 8 --held 3,4,5 --guessed 1,4 --skip`                                                                                                           | `Invalid response: a matching item must be shown`, and no `Response accepted` line          |
| M24 | `partition --global 5 --subsets final-answer-set:1/player-set@1:2,3 --find player-set@1`                                                                         | `Remaining Item Set: 4 5` and `Found subset player-set@1: 2 3`                              |
| M25 | `partition --global 5 --subsets final-answer-set:1,2/player-set@1:2,3`                                                                                           | `Invalid partition: subsets share an item`, and no `Remaining Item Set` line                |
| M26 | `respond --global 8 --correct 1,2 --held 3,4,5 --others 6 --responder 2 --guessed 1,2,6`                                                                         | `Responder: player 2` and `Matching items: 6`                                               |
| M27 | `partition --items 1,1,2 --subsets final-answer-set:1`                                                                                                           | `Precondition failed: the global item set must not contain duplicates` (exit code 1)        |
| M28 | `play-guess --seed 4`, then `1 1 2`, then `1 2 3`                                                                                                                | `Invalid guess: duplicate item. Try again.`, then one `Shown:` line                         |
| M29 | `play-match --seed 4 --players 2`, then `answer 1 2`, then `answer 1 2 3`                                                                                        | `Invalid move: size differs from the Final Answer Set. Try again.`, then one `Winner:` line |
