#!/usr/bin/env node
// Prints the CI report as Markdown. The workflow downloads every job's results
// into one folder and passes step outcomes as environment variables.
//
// Usage: node scripts/ci-report.js <results folder>
import { readFile } from "node:fs/promises";
import { join } from "node:path";

import { buildReport } from "./ci-report/markdown.js";
import {
  duplicationCounts,
  eslintCounts,
  lineCoverage,
  parseJUnit,
} from "./ci-report/results.js";

const CHECKS = [
  ["Formatting", "FORMAT_OUTCOME"],
  ["Lint", "LINT_OUTCOME"],
  ["Duplication", "DUPLICATES_OUTCOME"],
];
const SUITES = [
  ["Engine unit", "engine.xml", "engine.lcov"],
  ["Client unit", "client.xml", "client.lcov"],
  ["Scripts unit", "scripts.xml", null],
  ["End to end", "e2e.xml", null],
];

/**
 * @param {string} path
 * @returns {Promise<string | null>} Null when the file does not exist.
 */
async function readOptional(path) {
  return readFile(path, "utf8").catch(() => null);
}

/**
 * @param {string} folder
 * @returns {Promise<import("./ci-report/markdown.js").SuiteResult[]>}
 */
async function readSuites(folder) {
  return Promise.all(
    SUITES.map(async ([name, junitFile, lcovFile]) => {
      const junit = await readOptional(join(folder, junitFile));
      const lcov = lcovFile && (await readOptional(join(folder, lcovFile)));
      return {
        name,
        cases: junit === null ? null : parseJUnit(junit),
        coverage: lcov ? lineCoverage(lcov) : null,
      };
    }),
  );
}

/**
 * @param {string} folder
 * @returns {Promise<{ errors: number, warnings: number } | null>}
 */
async function readEslint(folder) {
  const text = await readOptional(join(folder, "eslint.json"));
  if (text === null) {
    return null;
  }
  const { errors, warnings } = eslintCounts(text);
  return { errors, warnings };
}

/**
 * @param {string} folder
 * @returns {Promise<{ clones: number, percentage: number } | null>}
 */
async function readDuplication(folder) {
  const text = await readOptional(join(folder, "jscpd-report.json"));
  if (text === null) {
    return null;
  }
  return duplicationCounts(text);
}

const folder = process.argv[2] ?? "results";
const report = buildReport({
  checks: CHECKS.map(([name, variable]) => ({
    name,
    outcome: process.env[variable] ?? "not run",
  })),
  suites: await readSuites(folder),
  eslint: await readEslint(folder),
  duplication: await readDuplication(folder),
  runUrl: process.env.RUN_URL ?? "",
});
process.stdout.write(`${report}\n`);
