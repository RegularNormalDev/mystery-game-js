// Reads the test cases a prototype module promises: the table rows whose first
// cell is a case ID such as T1, I12, GI4 or P2.

/** @typedef {{ id: string, section: string }} SpecCase */

const CASE_ID = /^[A-Z]{1,2}\d+$/;
const HEADING = /^#{2,4} (\S.*)$/;

/**
 * @param {string} line
 * @returns {string} The text of the first cell of a table row, or "" when the
 *   line is not a table row.
 */
function firstCell(line) {
  return line.startsWith("|") ? (line.split("|")[1] ?? "").trim() : "";
}

/**
 * @example
 * parseSpecCases("### 3.1 Results\n| T1 | a | b | c |"); // [{ id: "T1", section: "3.1 Results" }]
 *
 * @param {string} markdown A prototype module file.
 * @returns {SpecCase[]} One entry per case row, in document order, with the
 *   heading it sits under.
 */
export function parseSpecCases(markdown) {
  let section = "";
  const cases = [];
  for (const line of markdown.split("\n")) {
    section = line.match(HEADING)?.[1] ?? section;
    const id = firstCell(line);
    if (CASE_ID.test(id)) {
      cases.push({ id, section });
    }
  }
  return cases;
}
