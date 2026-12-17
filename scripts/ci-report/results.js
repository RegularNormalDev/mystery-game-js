// Reads test results written by node:test (JUnit, LCOV) and Playwright (JUnit).

/** @typedef {"passed" | "failed" | "skipped"} TestStatus */
/** @typedef {{ name: string, status: TestStatus }} TestCaseResult */
/** @typedef {{ passed: number, failed: number, skipped: number }} TestCounts */

const TEST_CASE = /<testcase\b([^>]*?)(?:\/>|>([\s\S]*?)<\/testcase>)/g;
const XML_ENTITIES = {
  "&quot;": '"',
  "&apos;": "'",
  "&lt;": "<",
  "&gt;": ">",
  "&amp;": "&",
};

/**
 * @example
 * parseJUnit('<testcase name="T1"/>'); // [{ name: "T1", status: "passed" }]
 *
 * @param {string} xml A JUnit XML document.
 * @returns {TestCaseResult[]} One entry per testcase, in document order.
 */
export function parseJUnit(xml) {
  return [...xml.matchAll(TEST_CASE)].map(([, attributes, body = ""]) => ({
    name: decodeXml(attributes.match(/\bname="([^"]*)"/)?.[1] ?? ""),
    status: caseStatus(body),
  }));
}

/**
 * @example
 * summarize([{ name: "T1", status: "passed" }]); // { passed: 1, failed: 0, skipped: 0 }
 *
 * @param {TestCaseResult[]} cases
 * @returns {TestCounts}
 */
export function summarize(cases) {
  const counts = { passed: 0, failed: 0, skipped: 0 };
  for (const { status } of cases) {
    counts[status] += 1;
  }
  return counts;
}

/**
 * The share of instrumented lines that ran, over every file of an LCOV report.
 *
 * @example
 * lineCoverage("LF:4\nLH:3\n"); // 75
 *
 * @param {string} lcov
 * @returns {number | null} A percentage with one decimal, or null with no lines.
 */
export function lineCoverage(lcov) {
  const total = (tag) =>
    [...lcov.matchAll(new RegExp(`^${tag}:(\\d+)$`, "gm"))].reduce(
      (sum, [, count]) => sum + Number(count),
      0,
    );
  const found = total("LF");
  return found === 0 ? null : Math.round((total("LH") / found) * 1000) / 10;
}

/**
 * @param {string} body The content between <testcase> and </testcase>.
 * @returns {TestStatus}
 */
function caseStatus(body) {
  if (/<(failure|error)\b/.test(body)) {
    return "failed";
  }
  return /<skipped\b/.test(body) ? "skipped" : "passed";
}

/**
 * @param {string} text
 * @returns {string}
 */
function decodeXml(text) {
  return text.replace(
    /&(quot|apos|lt|gt|amp);/g,
    (entity) => XML_ENTITIES[entity],
  );
}
