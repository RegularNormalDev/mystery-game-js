# CLAUDE.md

## Project purpose

This repository implements, in JavaScript, the game specified as pseudocode in `prototype/`.

## The prototype

- `prototype/` is a git submodule of `RegularNormalDev/engine-game-vibe-pseudocoding`. Treat it as read-only: never edit files in it or move it by hand. A GitHub Action keeps it up to date.
- The pseudocode is the source of truth. If a rule must change, it changes in the prototype repository first.
- Implement the last interaction of the latest deliverable (currently `prototype/deliverable1/interaction4/`). Read its `intent.md` and module files before writing code.
- Turn each module's given / when / then test cases into tests.
- `prototype/CLAUDE.md` applies to the prototype repository only. Its rule against creating source code does not apply here.
