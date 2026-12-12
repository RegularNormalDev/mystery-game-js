#!/usr/bin/env node
// Entry point of the mystery game client. See client/CLAUDE.md for usage.
import { runOnce, runShell } from "../src/cli.js";
import { createLineTerminal } from "../src/line-terminal.js";

const words = process.argv.slice(2);
const terminal = createLineTerminal(process.stdin, process.stdout);
const writeError = (line) => process.stderr.write(line);

if (words.length === 0) {
  await runShell(terminal, writeError);
} else {
  process.exitCode = await runOnce(words, terminal, writeError);
}
terminal.close();
