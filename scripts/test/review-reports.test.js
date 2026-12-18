import assert from "node:assert/strict";
import { describe, test } from "node:test";

import { checkPlan, resultFiles } from "../review-evidence/check-plan.js";
import { reportsEvidence } from "../review-evidence/reports.js";

const UNIT_XML = `<testsuites>
  <testcase name="T1 passes" time="0"/>
  <testcase name="T2 fails" time="0"><failure message="x">x</failure></testcase>
  <testcase name="T3 skipped" time="0"><skipped/></testcase>
</testsuites>`;
const E2E_XML = `<testsuites>
  <testcase name="final-answer: results › T1 a win" time="0"/>
  <testcase name="final-answer: invalid input › I1 a short answer" time="0"><failure message="x">x</failure></testcase>
  <testcase name="guessing-response: results › T3 one match" time="0"/>
  <testcase name="guessing-response: scenario › a valid response completes" time="0"/>
  <testcase name="help lists the commands" time="0"/>
</testsuites>`;

/**
 * @param {Record<string, string>} files
 * @returns {(path: string) => string | null}
 */
const reader = (files) => (path) => files[path] ?? null;

describe("reportsEvidence", () => {
  const files = {
    "results/eslint.json": JSON.stringify([
      { errorCount: 0, warningCount: 1, messages: [{ ruleId: "no-console" }] },
    ]),
    "results/jscpd-report.json": JSON.stringify({
      statistics: { total: { clones: 0, percentage: 0 } },
    }),
    "engine/results/engine.xml": UNIT_XML,
    "engine/results/engine.lcov": "SF:a.js\nLF:10\nLH:9\nend_of_record\n",
    "client/results/e2e.xml": E2E_XML,
  };
  const evidence = reportsEvidence(reader(files), [
    "final-answer",
    "guessing-response",
    "randomness",
  ]);

  test("reads the lint and duplication counts", () => {
    assert.deepEqual(evidence.eslint, {
      errors: 0,
      warnings: 1,
      byRule: { "no-console": 1 },
    });
    assert.deepEqual(evidence.duplication, { clones: 0, percentage: 0 });
  });

  test("reads each unit suite with its counts, coverage and failing tests", () => {
    const engine = evidence.unit.find(({ name }) => name === "engine");
    assert.deepEqual(engine, {
      name: "engine",
      passed: 1,
      failed: 1,
      skipped: 1,
      coverage: 90,
      failedCases: ["T2 fails"],
    });
  });

  test("a suite without a results file is reported as missing, not as passing", () => {
    assert.deepEqual(
      evidence.unit.find(({ name }) => name === "client"),
      {
        name: "client",
        missing: true,
      },
    );
  });

  test("reads the end-to-end totals and the evidence of each module that ran", () => {
    assert.deepEqual(
      { passed: evidence.e2e.passed, failed: evidence.e2e.failed },
      { passed: 4, failed: 1 },
    );
    assert.deepEqual(evidence.e2e.modules, [
      { module: "final-answer", total: 2, passed: 1, failedCases: ["I1"] },
      { module: "guessing-response", total: 1, passed: 1, failedCases: [] },
    ]);
  });

  test("everything is null or missing when nothing was run", () => {
    const empty = reportsEvidence(reader({}), ["final-answer"]);
    assert.equal(empty.eslint, null);
    assert.equal(empty.duplication, null);
    assert.equal(empty.e2e, null);
    assert.ok(empty.unit.every(({ missing }) => missing));
  });
});

describe("checkPlan", () => {
  test("runs formatting, lint, duplication, the three unit suites and the e2e tests, in that order", () => {
    assert.deepEqual(
      checkPlan({ skipE2e: false, files: [] }).map(({ name }) => name),
      [
        "format",
        "lint",
        "duplicates",
        "unit engine",
        "unit client",
        "unit scripts",
        "e2e",
      ],
    );
  });

  test("the e2e run uses the CI reporters that write the JUnit file", () => {
    const e2e = checkPlan({ skipE2e: false, files: [] }).find(
      ({ name }) => name === "e2e",
    );
    assert.deepEqual(e2e.env, { CI: "1" });
  });

  test("the format check covers the given files and skips types prettier does not know", () => {
    const format = checkPlan({ skipE2e: true, files: ["a.js", "b.md"] })[0];
    assert.deepEqual(format.args, [
      "prettier",
      "--check",
      "--ignore-unknown",
      "a.js",
      "b.md",
    ]);
  });

  test("skipping e2e leaves it out", () => {
    const names = checkPlan({ skipE2e: true, files: [] }).map(
      ({ name }) => name,
    );
    assert.ok(!names.includes("e2e"));
  });

  test("every result file a check writes is listed, so old ones can be removed first", () => {
    assert.ok(resultFiles().includes("client/results/e2e.xml"));
    assert.ok(resultFiles().includes("results/eslint.json"));
  });
});
