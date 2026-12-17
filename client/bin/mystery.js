#!/usr/bin/env node
// Entry point of the mystery game client. See client/CLAUDE.md for usage.
import { runProgram } from "../src/cli.js";

process.exitCode = await runProgram(process.argv.slice(2), {
  input: process.stdin,
  output: process.stdout,
  writeError: (line) => process.stderr.write(line),
});
