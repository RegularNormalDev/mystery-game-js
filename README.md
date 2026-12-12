# mystery-game-js

JavaScript implementation of the [Engine Game Prototype](https://github.com/RegularNormalDev/engine-game-vibe-pseudocoding), which describes the game as language-agnostic pseudocode.

The game lives in `engine/` and is built one prototype interaction at a time. It has the four modules of the first delivery: `final-answer`, `randomness`, `turn-flow` and `config`.

## Tests

Node 22 or later.

```sh
cd engine
npm install
npm test
```

## The `prototype/` folder

`prototype/` is a git submodule that points to the `main` branch of the prototype repository. Its pseudocode is the source of truth: change rules there first, then implement them here.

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
