// Reads prototype/vocabulary.md: each term with the pseudocode names it owns
// and the words not to use for it, plus the naming points the vocabulary
// already admits are open, so a reviewer does not report them as new.

/**
 * @typedef {object} VocabularyTerm
 * @property {string} term
 * @property {string} section The heading the term's table is under.
 * @property {string[]} pseudocode Names written in backticks.
 * @property {string[]} doNotUse
 */
/** @typedef {{ name: string, point: string }} OpenPoint */

const BACKTICKED = /`([^`]+)`/g;

/**
 * @param {string} line
 * @returns {string[]} The trimmed cells of a table row.
 */
function cellsOf(line) {
  return line
    .split("|")
    .slice(1, -1)
    .map((cell) => cell.trim());
}

/**
 * @param {string} markdown
 * @returns {{ section: string, header: string[], rows: string[][] }[]} Every
 *   table, with the heading it sits under. A table ends at the first line that
 *   is not a table row.
 */
function readTables(markdown) {
  const tables = [];
  let section = "";
  let inTable = false;
  for (const line of markdown.split("\n")) {
    if (!line.startsWith("|")) {
      inTable = false;
      section = line.startsWith("#") ? line.replace(/^#+/, "").trim() : section;
    } else if (inTable) {
      tables.at(-1).rows.push(cellsOf(line));
    } else {
      tables.push({ section, header: cellsOf(line), rows: [] });
      inTable = true;
    }
  }
  // The first row after the header is the |---| separator.
  return tables.map((table) => ({ ...table, rows: table.rows.slice(1) }));
}

/**
 * @param {string} cell
 * @returns {string[]} The names in backticks.
 */
function backticked(cell) {
  return [...cell.matchAll(BACKTICKED)].map(([, name]) => name);
}

/**
 * @param {string} cell
 * @returns {string[]} The comma separated words, without empty ones.
 */
function listOf(cell) {
  return cell
    .split(",")
    .map((word) => word.trim())
    .filter(Boolean);
}

/**
 * @example
 * parseVocabulary(markdown).terms[0].doNotUse; // ["deck"]
 *
 * @param {string} markdown The text of prototype/vocabulary.md.
 * @returns {{ terms: VocabularyTerm[], openPoints: OpenPoint[] }}
 */
export function parseVocabulary(markdown) {
  const tables = readTables(markdown);
  const terms = tables
    .filter(({ header }) => header.includes("Do not use"))
    .flatMap(({ section, header, rows }) =>
      rows.map((cells) => ({
        term: cells[header.indexOf("Term")],
        section,
        pseudocode: backticked(cells[header.indexOf("In pseudocode")]),
        doNotUse: listOf(cells[header.indexOf("Do not use")]),
      })),
    );
  const openPoints = tables
    .filter(({ section }) => section === "Open naming points")
    .flatMap(({ rows }) =>
      rows.map(([name, point]) => ({ name: name.replaceAll("`", ""), point })),
    );
  return { terms, openPoints };
}
