// The checks a review runs, as data, so the order and the files they write
// are one list. The commands are the ones CI runs.

/**
 * @typedef {object} Check
 * @property {string} name
 * @property {string} command
 * @property {string[]} args
 * @property {Record<string, string>} [env]
 */

/** The files the checks write, relative to the repository root. */
const RESULT_FILES = [
  "results/eslint.json",
  "results/jscpd-report.json",
  "engine/results/engine.xml",
  "engine/results/engine.lcov",
  "client/results/client.xml",
  "client/results/client.lcov",
  "results/scripts.xml",
  "client/results/e2e.xml",
];

/**
 * @example
 * checkPlan({ skipE2e: true, files: ["a.js"] }).length; // 6
 *
 * @param {{ skipE2e: boolean, files: string[] }} options `files` is what git
 *   would commit: the format check covers only those, so a file that is
 *   ignored on this machine, such as editor settings, cannot fail it.
 * @returns {Check[]} In the order they run.
 */
export function checkPlan({ skipE2e, files }) {
  const checks = [
    {
      name: "format",
      command: "npx",
      args: ["prettier", "--check", "--ignore-unknown", ...files],
    },
    {
      name: "lint",
      command: "npx",
      args: ["eslint", ".", "--format", "json", "-o", "results/eslint.json"],
    },
    { name: "duplicates", command: "npx", args: ["jscpd"] },
    {
      name: "unit engine",
      command: "npm",
      args: ["run", "test:ci", "--prefix", "engine"],
    },
    {
      name: "unit client",
      command: "npm",
      args: ["run", "test:ci", "--prefix", "client"],
    },
    { name: "unit scripts", command: "npm", args: ["run", "test:scripts:ci"] },
    {
      name: "e2e",
      command: "npm",
      args: ["run", "test:e2e"],
      env: { CI: "1" },
    },
  ];
  return skipE2e ? checks.filter(({ name }) => name !== "e2e") : checks;
}

/**
 * @returns {string[]} Every file a check writes, to remove before a run so an
 *   old result cannot pass for a new one.
 */
export function resultFiles() {
  return [...RESULT_FILES];
}
