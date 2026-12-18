// Starts the reviewer as a new process, so it always has a fresh context. Any
// agent CLI works: the command is a setting, not code.
import { spawnSync } from "node:child_process";

const MAX_OUTPUT_BYTES = 64 * 1024 * 1024;

/**
 * @typedef {object} ReviewerConfig The contents of review/reviewer.json.
 * @property {string} command The agent's executable; empty when not set up.
 * @property {string[]} args Its arguments, such as a read-only sandbox flag.
 * @property {"stdin" | "argument"} promptVia How the prompt is given.
 */

/**
 * @example
 * runReviewer({ command: "agent", args: ["--read-only"], promptVia: "stdin" }, prompt, root); // { exitCode: 0, output: "# Report…" }
 *
 * @param {ReviewerConfig} config
 * @param {string} prompt
 * @param {string} cwd Where the reviewer runs: the repository root.
 * @returns {{ exitCode: number, output: string }} What the reviewer printed.
 * @throws {Error} When no reviewer is configured or it cannot start.
 */
export function runReviewer({ command, args, promptVia }, prompt, cwd) {
  if (command === "") {
    throw new Error(
      'No reviewer is configured. Install your agent\'s CLI, then set "command", "args" and "promptVia" in review/reviewer.json.',
    );
  }
  const viaArgument = promptVia === "argument";
  const result = spawnSync(command, viaArgument ? [...args, prompt] : args, {
    cwd,
    input: viaArgument ? undefined : prompt,
    encoding: "utf8",
    maxBuffer: MAX_OUTPUT_BYTES,
    stdio: ["pipe", "pipe", "inherit"],
  });
  if (result.error) {
    throw new Error(
      `Cannot start the reviewer "${command}": ${result.error.message}`,
    );
  }
  return { exitCode: result.status ?? 1, output: result.stdout };
}
