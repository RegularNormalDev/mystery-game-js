import assert from "node:assert/strict";
import { describe, test } from "node:test";

import {
  duplicationCounts,
  eslintCounts,
  evidenceCases,
  lineCoverage,
  parseJUnit,
  summarize,
} from "../ci-report/results.js";
import { REPORT_MARKER, buildReport } from "../ci-report/markdown.js";

// Shapes as written by node:test's junit reporter and by Playwright.
const NODE_JUNIT = `<?xml version="1.0" encoding="utf-8"?>
<testsuites>
  <testsuite name="game results">
    <testcase name="T1 a correct answer is &quot;Correct&quot;" time="0.001" classname="test"/>
    <testcase name="T2 fails" time="0.001" classname="test">
      <failure type="testCodeFailure" message="boom">boom</failure>
    </testcase>
    <testcase name="T3 skipped" time="0" classname="test"><skipped type="skipped"/></testcase>
  </testsuite>
</testsuites>`;
const PLAYWRIGHT_JUNIT = `<testsuites tests="2" failures="0">
  <testsuite name="test/e2e/final-answer.spec.js">
    <testcase name="final-answer: game results › T1 a correct answer is Correct" classname="final-answer.spec.js" time="0.5">
      <system-out>[[ATTACHMENT|T1 evidence.png]]</system-out>
    </testcase>
    <testcase name="final-answer: invalid input › I3 an empty answer is invalid" classname="final-answer.spec.js" time="0.5"></testcase>
    <testcase name="item-collection: results › T4 the sizes add up" classname="item-collection.spec.js" time="0.5"></testcase>
    <testcase name="item-collection: precondition failures › P1 a Global Item Set of 1 item" classname="item-collection.spec.js" time="0.5"></testcase>
    <testcase name="help lists the commands" classname="web-terminal.spec.js" time="0.4"></testcase>
    <testcase name="guessing-response: results › T3 one match allows only that item" classname="guessing-response.spec.js" time="0.5"></testcase>
    <testcase name="guessing-response: invalid input › I5 Skip when one item matches" classname="guessing-response.spec.js" time="0.5"></testcase>
    <testcase name="guessing-response: scenario › a valid response completes the round" classname="guessing-response.spec.js" time="0.5"></testcase>
  </testsuite>
</testsuites>`;

describe("results", () => {
  test("parseJUnit reads names and statuses, decoding entities", () => {
    assert.deepEqual(parseJUnit(NODE_JUNIT), [
      { name: 'T1 a correct answer is "Correct"', status: "passed" },
      { name: "T2 fails", status: "failed" },
      { name: "T3 skipped", status: "skipped" },
    ]);
  });

  test("summarize counts each status", () => {
    assert.deepEqual(summarize(parseJUnit(NODE_JUNIT)), {
      passed: 1,
      failed: 1,
      skipped: 1,
    });
  });

  test("lineCoverage adds up LCOV line counts", () => {
    const lcov =
      "SF:a.js\nLF:10\nLH:9\nend_of_record\nSF:b.js\nLF:10\nLH:10\nend_of_record\n";
    assert.equal(lineCoverage(lcov), 95);
  });

  test("lineCoverage of no lines is null", () => {
    assert.equal(lineCoverage(""), null);
  });
});

describe("buildReport", () => {
  const passingInput = {
    checks: [
      { name: "Formatting", outcome: "success" },
      { name: "Lint", outcome: "success" },
    ],
    suites: [
      {
        name: "Engine unit",
        cases: parseJUnit(NODE_JUNIT).slice(0, 1),
        coverage: 98.5,
      },
      {
        name: "End to end",
        cases: parseJUnit(PLAYWRIGHT_JUNIT),
        coverage: null,
      },
    ],
    eslint: { errors: 0, warnings: 0 },
    duplication: { clones: 0, percentage: 0 },
    runUrl: "https://github.com/o/r/actions/runs/1",
  };

  test("starts with the marker so the comment can be updated", () => {
    assert.ok(buildReport(passingInput).startsWith(REPORT_MARKER));
  });

  test("a passing run shows a passing headline, counts and coverage", () => {
    const report = buildReport(passingInput);
    assert.match(report, /## ✅ CI passed/);
    assert.match(report, /\| Engine unit \| ✅ \| 1 \| 0 \| 0 \| 98\.5% \|/);
    assert.match(report, /\| End to end \| ✅ \| 8 \| 0 \| 0 \| - \|/);
    assert.match(report, /ESLint: 0 errors, 0 warnings/);
    assert.match(report, /jscpd: 0 clones \(0%\)/);
  });

  test("lists the final-answer evidence by case ID with a link to the screenshots", () => {
    const report = buildReport(passingInput);
    assert.match(report, /\| T1 \| a correct answer is Correct \| ✅ \|/);
    assert.match(report, /\| I3 \| an empty answer is invalid \| ✅ \|/);
    assert.ok(!report.includes("help lists the commands |"));
    assert.ok(report.includes("(https://github.com/o/r/actions/runs/1)"));
  });

  test("gives each module its own section, ahead of the generic tables", () => {
    const report = buildReport(passingInput);
    const finalAnswer = report.indexOf(
      "### ✅ Final-answer evidence (client side)",
    );
    const guessing = report.indexOf(
      "### ✅ Guessing-response evidence (client side)",
    );
    assert.ok(finalAnswer > 0 && guessing > finalAnswer);
    assert.ok(guessing < report.indexOf("### Code quality"));
    assert.ok(guessing < report.indexOf("### Tests"));
    assert.match(
      report,
      /2 of 2 cases passed\. Each case ran as a `judge` command/,
    );
    assert.match(
      report,
      /2 of 2 cases passed\. Each case ran as a `respond` command/,
    );
  });

  test("item-collection has its own section with P cases listed", () => {
    const report = buildReport(passingInput);
    assert.match(report, /### ✅ Item-collection evidence \(client side\)/);
    assert.match(
      report,
      /2 of 2 cases passed\. Each case ran as a `partition` command/,
    );
    assert.match(report, /\| P1 \| a Global Item Set of 1 item \| ✅ \|/);
  });

  test("lists the guessing-response cases by ID, without its other flows", () => {
    const report = buildReport(passingInput);
    assert.match(report, /\| T3 \| one match allows only that item \| ✅ \|/);
    assert.match(report, /\| I5 \| Skip when one item matches \| ✅ \|/);
    assert.ok(!report.includes("a valid response completes the round |"));
  });

  test("a failing evidence case marks only its own module", () => {
    const failing = PLAYWRIGHT_JUNIT.replace(
      'time="0.5"></testcase>\n    <testcase name="guessing-response: scenario',
      'time="0.5"><failure message="x">x</failure></testcase>\n    <testcase name="guessing-response: scenario',
    );
    const report = buildReport({
      ...passingInput,
      suites: [
        { name: "End to end", cases: parseJUnit(failing), coverage: null },
      ],
    });
    assert.match(report, /### ✅ Final-answer evidence/);
    assert.match(report, /### ❌ Guessing-response evidence/);
    assert.match(report, /1 of 2 cases passed/);
  });

  test("a failing check or test turns the headline red and names the failures", () => {
    const report = buildReport({
      ...passingInput,
      checks: [{ name: "Lint", outcome: "failure" }],
      suites: [
        { name: "Engine unit", cases: parseJUnit(NODE_JUNIT), coverage: null },
      ],
    });
    assert.match(report, /## ❌ CI failed/);
    assert.match(report, /\| Lint \| ❌ failure \|/);
    assert.match(report, /- Engine unit: T2 fails/);
  });

  test("a suite with no results file is shown as missing, not as passing", () => {
    const report = buildReport({
      ...passingInput,
      suites: [{ name: "End to end", cases: null, coverage: null }],
    });
    assert.match(report, /\| End to end \| ⚠️ no results \|/);
    assert.match(report, /## ❌ CI failed/);
  });
});

describe("shared result readers", () => {
  test("eslintCounts adds up errors and warnings, and tallies the rules", () => {
    const json = JSON.stringify([
      { errorCount: 1, warningCount: 0, messages: [{ ruleId: "max-lines" }] },
      {
        errorCount: 1,
        warningCount: 1,
        messages: [{ ruleId: "max-lines" }, { ruleId: null }],
      },
    ]);
    assert.deepEqual(eslintCounts(json), {
      errors: 2,
      warnings: 1,
      byRule: { "max-lines": 2, "(no rule)": 1 },
    });
  });

  test("duplicationCounts reads the jscpd totals", () => {
    const json = JSON.stringify({
      statistics: { total: { clones: 2, percentage: 0.4 } },
    });
    assert.deepEqual(duplicationCounts(json), { clones: 2, percentage: 0.4 });
  });

  test("evidenceCases lists the cases of one module with their ID and status", () => {
    const cases = [
      { name: "guessing-response: results › T3 one match", status: "passed" },
      {
        name: "guessing-response: invalid input › GI4 a case",
        status: "failed",
      },
      { name: "final-answer: results › T1 other module", status: "passed" },
      {
        name: "guessing-response: scenario › a valid response completes",
        status: "passed",
      },
    ];
    assert.deepEqual(evidenceCases(cases, "guessing-response"), [
      { id: "T3", title: "one match", status: "passed" },
      { id: "GI4", title: "a case", status: "failed" },
    ]);
  });
});
