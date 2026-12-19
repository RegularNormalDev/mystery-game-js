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

/**
 * @example
 * eslintCounts('[{"errorCount":1,"warningCount":0,"messages":[]}]').errors; // 1
 *
 * @param {string} json ESLint's `--format json` output.
 * @returns {{ errors: number, warnings: number, byRule: Record<string, number> }}
 *   The totals, and how many messages each rule gave.
 */
export function eslintCounts(json) {
  const files = JSON.parse(json);
  const total = (key) => files.reduce((sum, file) => sum + file[key], 0);
  const byRule = {};
  for (const { ruleId } of files.flatMap((file) => file.messages ?? [])) {
    const name = ruleId ?? "(no rule)";
    byRule[name] = (byRule[name] ?? 0) + 1;
  }
  return {
    errors: total("errorCount"),
    warnings: total("warningCount"),
    byRule,
  };
}

/**
 * @example
 * duplicationCounts('{"statistics":{"total":{"clones":0,"percentage":0}}}').clones; // 0
 *
 * @param {string} json jscpd's JSON report.
 * @returns {{ clones: number, percentage: number }}
 */
export function duplicationCounts(json) {
  const { clones, percentage } = JSON.parse(json).statistics.total;
  return { clones, percentage };
}

/**
 * Playwright names a module's evidence tests "<module>: <kind> › T1 <title>".
 *
 * @example
 * evidenceCases([{ name: "final-answer: results › T1 a win", status: "passed" }], "final-answer"); // [{ id: "T1", title: "a win", status: "passed" }]
 *
 * @param {TestCaseResult[]} cases
 * @param {string} module The module's prefix, such as guessing-response.
 * @returns {{ id: string, title: string, status: TestStatus }[]} The module's
 *   evidence cases, in order. Other tests of the same file are not included.
 */
export function evidenceCases(cases, module) {
  const prefix = `${module}: `;
  return cases
    .filter(({ name }) => name.startsWith(prefix))
    .map(({ name, status }) => ({
      parts: name.slice(prefix.length).split(" › "),
      status,
    }))
    .map(({ parts, status }) => ({ label: parts.at(-1) ?? "", status }))
    .map(({ label, status }) => {
      const space = label.indexOf(" ");
      return {
        id: label.slice(0, space),
        title: label.slice(space + 1),
        status,
      };
    })
    .filter(({ id }) => /^[A-Z]{1,2}\d+$/.test(id));
}
