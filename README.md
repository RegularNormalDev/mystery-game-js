# mystery-game-js

JavaScript implementation of the [Engine Game Prototype](https://github.com/RegularNormalDev/engine-game-vibe-pseudocoding), which describes the game as language-agnostic pseudocode.

The game lives in `engine/` and is built one prototype interaction at a time. It covers deliveries 1 and 2 and all of delivery 3: `final-answer`, `randomness`, `turn` (`turn-flow`, `sub-turn`), `config` (`isolated-config`, `connected-config`, `item-distribution`), `item-collection`, `guessing-response`, `action` and `guess`.

There are two flows:

- **Final answer:** players try to guess the Final Answer Set, once each, until there is one winner.
- **Guessing response:** players respond to a guess in turn, by showing a matching item or skipping.

## Tests

Node 22 or later.

```sh
npm install          # at the root: lint, duplication and formatting tools, and git hooks
cd engine
npm install
npm test
```

## Quality checks

Every commit runs prettier and ESLint on the staged files, jscpd for duplicated code, and the unit tests of the engine and the client. Every push also runs the Playwright end-to-end tests. Run the commit checks by hand with `npm run check` at the root.

## Continuous integration

GitHub Actions runs the same checks on every pull request and on pushes to `develop` and `main`: formatting, lint, duplication, unit tests with line coverage, and the Playwright end-to-end tests. One comment on the pull request shows the result of each check and suite, any failed tests, and the **final-answer evidence**: every final-answer case of the prototype that a client can reach, run through the client's `judge` command in the browser terminal. The screenshots are in the `playwright-html-report` artifact of the run.

## Client

A command line client in `client/` uses the engine as a Node library (`mystery-game-engine`).

```sh
cd client
npm install
npm start                        # interactive shell
node bin/mystery.js play-final-answer --seed 7
node bin/mystery.js play-guessing-response --seed 7
npm run web                      # the same CLI in a browser terminal, http://localhost:4173
```

Tests:

```sh
npm test                         # unit tests
npx playwright install chromium  # once
npm run test:e2e                 # the CLI and the browser terminal, with Playwright
```

Claude Code can also test the client through the Playwright MCP server defined in `.mcp.json`; the procedure is in `client/CLAUDE.md`.

## The `prototype/` folder

`prototype/` is a git submodule that points to the `delivery3` branch of the prototype repository. Its pseudocode is the source of truth: change rules there first, then implement them here.

## Clone

```sh
git clone --recurse-submodules https://github.com/RegularNormalDev/mystery-game-js.git
```

If you already cloned without that option:

```sh
git submodule update --init
```

## Updates

The [Update prototype](.github/workflows/update-prototype.yml) workflow runs once a day and commits the latest version of the prototype. To update at once, run it from the Actions tab, or:

```sh
gh workflow run update-prototype.yml
```

Then refresh your local copy:

```sh
git pull && git submodule update --init
```

GitHub disables scheduled workflows in public repositories after 60 days without activity. If that happens, enable it again from the Actions tab.
