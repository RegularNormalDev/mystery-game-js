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
// The two modules of the engine get a section each, ahead of the generic
// tables. Their Playwright cases are named "<prefix>: <kind> › T1 <title>",
// such as "final-answer: game results › T1 a correct answer is Correct".
const MODULES = [
  {
    prefix: "item-collection",
    title: "Item-collection evidence (client side)",
    command: "partition",
  },
  {
    prefix: "final-answer",
    title: "Final-answer evidence (client side)",
    command: "judge",
  },
  {
    prefix: "guessing-response",
    title: "Guessing-response evidence (client side)",
    command: "respond",
  },
];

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
    ...MODULES.map((module) => evidenceSection(module, input)),
    checksSection(input),
    suitesSection(input.suites),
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
 * @param {{ prefix: string, title: string, command: string }} module
 * @param {ReportInput} input
 * @returns {string} Empty when no case of the module ran.
 */
function evidenceSection({ prefix, title, command }, { suites, runUrl }) {
  const pattern = new RegExp(`^${prefix}: .+ › ([TWIP]\\d+) (.+)$`);
  const found = suites
    .flatMap(({ cases }) => cases ?? [])
    .map(({ name, status }) => ({ match: name.match(pattern), status }))
    .filter(({ match }) => match);
  if (found.length === 0) {
    return "";
  }
  const passed = found.filter(({ status }) => status === "passed").length;
  const icon = passed === found.length ? "✅" : "❌";
  const rows = found.map(
    ({ match: [, id, caseTitle], status }) =>
      `| ${id} | ${caseTitle} | ${statusIcon(status)} |`,
  );
  const intro = `${passed} of ${found.length} cases passed. Each case ran as a \`${command}\` command in the browser terminal. Screenshots are in the [Playwright HTML report](${runUrl}) artifact.`;
  return [
    `### ${icon} ${title}`,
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
