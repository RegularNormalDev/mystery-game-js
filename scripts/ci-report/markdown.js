// Builds the Markdown report posted on every pull request.
import { summarize } from "./results.js";

/** @typedef {import("./results.js").TestCaseResult} TestCaseResult */
/**
 * @typedef {object} SuiteResult
 * @property {string} name
 * @property {TestCaseResult[] | null} cases Null when the results file is missing.
 * @property {number | null} coverage Line coverage percentage.
 */
/**
 * @typedef {object} ReportInput
 * @property {{ name: string, outcome: string }[]} checks Step outcomes from Actions.
 * @property {SuiteResult[]} suites
 * @property {{ errors: number, warnings: number } | null} eslint
 * @property {{ clones: number, percentage: number } | null} duplication
 * @property {string} runUrl Where the HTML report with screenshots is.
 */

// Lets the workflow find its own comment and edit it instead of adding one.
export const REPORT_MARKER = "<!-- ci-report -->";
// Matches "final-answer: game results › T1 a correct answer is Correct".
const FINAL_ANSWER_CASE = /^final-answer: .+ › ([TWIP]\d+) (.+)$/;

/**
 * @example
 * buildReport({ checks: [], suites: [], eslint: null, duplication: null, runUrl: "" });
 *
 * @param {ReportInput} input
 * @returns {string}
 */
export function buildReport(input) {
  return [
    REPORT_MARKER,
    headline(input),
    checksSection(input),
    suitesSection(input.suites),
    evidenceSection(input),
    failuresSection(input.suites),
    `[Workflow run and Playwright HTML report](${input.runUrl})`,
  ]
    .filter(Boolean)
    .join("\n\n");
}

/**
 * @param {ReportInput} input
 * @returns {string}
 */
function headline({ checks, suites }) {
  const checksPassed = checks.every(({ outcome }) => outcome === "success");
  const suitesPassed = suites.every(
    ({ cases }) => cases !== null && summarize(cases).failed === 0,
  );
  return checksPassed && suitesPassed ? "## ✅ CI passed" : "## ❌ CI failed";
}

/**
 * @param {ReportInput} input
 * @returns {string}
 */
function checksSection({ checks, eslint, duplication }) {
  const rows = checks.map(
    ({ name, outcome }) => `| ${name} | ${outcomeCell(outcome)} |`,
  );
  const details = [
    eslint && `ESLint: ${eslint.errors} errors, ${eslint.warnings} warnings`,
    duplication &&
      `jscpd: ${duplication.clones} clones (${duplication.percentage}%)`,
  ].filter(Boolean);
  return [
    "### Code quality",
    "| Check | Result |",
    "|---|---|",
    ...rows,
    "",
    details.join(" · "),
  ].join("\n");
}

/**
 * @param {SuiteResult[]} suites
 * @returns {string}
 */
function suitesSection(suites) {
  const rows = suites.map(({ name, cases, coverage }) => {
    if (cases === null) {
      return `| ${name} | ⚠️ no results | - | - | - | - |`;
    }
    const { passed, failed, skipped } = summarize(cases);
    const coverageCell = coverage === null ? "-" : `${coverage}%`;
    return `| ${name} | ${failed === 0 ? "✅" : "❌"} | ${passed} | ${failed} | ${skipped} | ${coverageCell} |`;
  });
  const header =
    "| Suite | Result | Passed | Failed | Skipped | Line coverage |\n|---|---|---|---|---|---|";
  return ["### Tests", header, ...rows].join("\n");
}

/**
 * @param {ReportInput} input
 * @returns {string} Empty when no final-answer case ran.
 */
function evidenceSection({ suites, runUrl }) {
  const rows = suites
    .flatMap(({ cases }) => cases ?? [])
    .map(({ name, status }) => [name.match(FINAL_ANSWER_CASE), status])
    .filter(([match]) => match)
    .map(
      ([[, id, title], status]) =>
        `| ${id} | ${title} | ${statusIcon(status)} |`,
    );
  if (rows.length === 0) {
    return "";
  }
  const intro = `Each case ran as a \`judge\` command in the browser terminal. Screenshots are in the [Playwright HTML report](${runUrl}) artifact.`;
  return [
    "### Final-answer evidence (client side)",
    intro,
    "",
    "| Case | Test | Result |",
    "|---|---|---|",
    ...rows,
  ].join("\n");
}

/**
 * @param {SuiteResult[]} suites
 * @returns {string} Empty when nothing failed.
 */
function failuresSection(suites) {
  const failures = suites.flatMap(({ name, cases }) =>
    (cases ?? [])
      .filter(({ status }) => status === "failed")
      .map((test) => `- ${name}: ${test.name}`),
  );
  return failures.length === 0
    ? ""
    : ["### Failed tests", ...failures].join("\n");
}

/**
 * @param {string} outcome A step outcome: success, failure, cancelled, skipped.
 * @returns {string}
 */
function outcomeCell(outcome) {
  return outcome === "success" ? "✅" : "❌ " + outcome;
}

/**
 * @param {import("./results.js").TestStatus} status
 * @returns {string}
 */
function statusIcon(status) {
  return { passed: "✅", failed: "❌", skipped: "⏭️" }[status];
}
