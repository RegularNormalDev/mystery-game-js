# client/CLAUDE.md

## Purpose

A client of the engine, for end-to-end testing and demonstration only. The prototype does not specify it, because its focus is the engine.

**Do not start work here until interaction 4 is done and the user asks for it.**

## Scope

- A very simple command line interface to try the engine.
- Automated end-to-end tests with the Playwright test runner, driving the CLI process.

## Rules

- Use the engine only through the exports of its modules in `engine/src/`.
- Hold no game rules. If a rule is missing, it belongs in the prototype first, then in `engine/`.
- Follow the code style, comments, tests and formatting rules of `engine/CLAUDE.md`.
- User-facing output is plain text. Debugging logs are structured JSON.
