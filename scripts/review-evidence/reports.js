// Reads what the checks wrote: lint and duplication counts, unit and
// end-to-end results. It reads files only; running the checks is the
// caller's job.
import {
  duplicationCounts,
  eslintCounts,
  evidenceCases,
  lineCoverage,
  parseJUnit,
  summarize,
} from "../ci-report/results.js";

const UNIT_SUITES = [
  ["engine", "engine/results/engine.xml", "engine/results/engine.lcov"],
  ["client", "client/results/client.xml", "client/results/client.lcov"],
  ["scripts", "results/scripts.xml", null],
];

/**
 * @param {import("../ci-report/results.js").TestCaseResult[]} cases
 * @returns {string[]} The names of the failed tests.
 */
function failedNames(cases) {
  return cases
    .filter(({ status }) => status === "failed")
    .map(({ name }) => name);
}

/**
 * @param {(path: string) => string | null} read
 * @param {[string, string, string | null]} suite Name, JUnit file, LCOV file.
 * @returns {object} The suite's counts, or { missing: true }.
 */
function unitSuite(read, [name, junitFile, lcovFile]) {
  const junit = read(junitFile);
  if (junit === null) {
    return { name, missing: true };
  }
  const cases = parseJUnit(junit);
  const lcov = lcovFile === null ? null : read(lcovFile);
  return {
    name,
    ...summarize(cases),
    coverage: lcov === null ? null : lineCoverage(lcov),
    failedCases: failedNames(cases),
  };
}

/**
 * @param {import("../ci-report/results.js").TestCaseResult[]} cases
 * @param {string[]} modules
 * @returns {{ module: string, total: number, passed: number, failedCases: string[] }[]}
 *   One entry per module that has evidence cases.
 */
function moduleEvidence(cases, modules) {
  return modules
    .map((module) => ({ module, found: evidenceCases(cases, module) }))
    .filter(({ found }) => found.length > 0)
    .map(({ module, found }) => ({
      module,
      total: found.length,
      passed: found.filter(({ status }) => status === "passed").length,
      failedCases: found
        .filter(({ status }) => status === "failed")
        .map(({ id }) => id),
    }));
}

/**
 * @example
 * reportsEvidence(read, ["final-answer"]).e2e.modules[0].module; // "final-answer"
 *
 * @param {(path: string) => string | null} read Reads a file relative to the
 *   repository root; null when it does not exist.
 * @param {string[]} modules Modules whose client evidence to count.
 * @returns {object} lint, duplication, unit and e2e results; null or missing
 *   where a check left no file.
 */
export function reportsEvidence(read, modules) {
  const eslint = read("results/eslint.json");
  const duplication = read("results/jscpd-report.json");
  const e2e = read("client/results/e2e.xml");
  const e2eCases = e2e === null ? null : parseJUnit(e2e);
  return {
    eslint: eslint === null ? null : eslintCounts(eslint),
    duplication: duplication === null ? null : duplicationCounts(duplication),
    unit: UNIT_SUITES.map((suite) => unitSuite(read, suite)),
    e2e:
      e2eCases === null
        ? null
        : {
            ...summarize(e2eCases),
            failedCases: failedNames(e2eCases),
            modules: moduleEvidence(e2eCases, modules),
          },
  };
}
