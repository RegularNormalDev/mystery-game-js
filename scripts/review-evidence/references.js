// Finds which test cases a test file names. A test names a case when a quoted
// string starts with its ID, as in test("T1 the smallest subset", ...),
// ["I3 an empty subset", ...] or { id: "GI4" }. Comments and IDs in the middle
// of a sentence do not count.

const CASE_REFERENCE = /["'`]([A-Z]{1,2}\d+)(?=[\s:"'`])/g;

/**
 * @example
 * [...findCaseReferences('test("T1 a case", () => {})')]; // ["T1"]
 *
 * @param {string} source The text of a test file.
 * @returns {Set<string>} The case IDs it names.
 */
export function findCaseReferences(source) {
  return new Set([...source.matchAll(CASE_REFERENCE)].map(([, id]) => id));
}
