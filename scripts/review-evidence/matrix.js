// The case matrix: for each prototype module, which of its test cases an
// engine test names and which a client evidence test names. It only reads
// names. It does not run anything, and does not judge whether a test is good.
import { parseSpecCases } from "./cases.js";
import { findCaseReferences } from "./references.js";

/**
 * @typedef {object} ModuleConfig
 * @property {string} name
 * @property {string} spec Path of the prototype module file.
 * @property {string[]} engineTests Engine test files for this module.
 * @property {string[]} clientEvidence Client files that show its cases; empty
 *   when the module has no client evidence.
 * @property {Record<string, string>} [clientUnreachable] Case ID to the
 *   reason a client cannot reach it.
 */
/**
 * @typedef {object} ModuleMatrix
 * @property {string} name
 * @property {number} total
 * @property {{ id: string, section: string, engine: string[], client: string[] }[]} cases
 * @property {string[]} missingEngine Cases no engine test names.
 * @property {string[] | null} missingClient Cases no client file names and
 *   that are not declared unreachable; null when no client evidence is expected.
 * @property {Record<string, string>} unreachable
 * @property {string[]} unknownEngineIds IDs engine tests name that the prototype lacks.
 * @property {string[]} unknownClientIds Same, for the client files.
 * @property {string[]} duplicateIds IDs the prototype uses twice.
 */

/**
 * @param {string[]} files
 * @param {(path: string) => string} readText
 * @returns {Map<string, Set<string>>} File path to the case IDs it names.
 */
function referencesByFile(files, readText) {
  return new Map(
    files.map((file) => [file, findCaseReferences(readText(file))]),
  );
}

/**
 * @param {Map<string, Set<string>>} byFile
 * @param {string} id
 * @returns {string[]} The files that name the case.
 */
function filesNaming(byFile, id) {
  return [...byFile].filter(([, ids]) => ids.has(id)).map(([file]) => file);
}

/**
 * @param {Map<string, Set<string>>} byFile
 * @param {Set<string>} known
 * @returns {string[]} IDs named in the files that are not in `known`.
 */
function unknownIds(byFile, known) {
  const named = new Set([...byFile.values()].flatMap((ids) => [...ids]));
  return [...named].filter((id) => !known.has(id)).sort();
}

/**
 * @param {string[]} ids
 * @returns {string[]} The IDs that appear more than once.
 */
function repeated(ids) {
  return [...new Set(ids.filter((id, index) => ids.indexOf(id) !== index))];
}

/**
 * @example
 * buildMatrix([{ name: "demo", spec: "s.md", engineTests: [], clientEvidence: [] }], read)[0].total; // 4
 *
 * @param {ModuleConfig[]} modules
 * @param {(path: string) => string} readText Throws when a file is missing.
 * @returns {ModuleMatrix[]}
 */
export function buildMatrix(modules, readText) {
  return modules.map((module) => moduleMatrix(module, readText));
}

/**
 * @param {ModuleConfig} module
 * @param {(path: string) => string} readText
 * @returns {ModuleMatrix}
 */
function moduleMatrix(module, readText) {
  const { name, spec, engineTests, clientEvidence } = module;
  const unreachable = module.clientUnreachable ?? {};
  const specCases = parseSpecCases(readText(spec));
  const engine = referencesByFile(engineTests, readText);
  const client = referencesByFile(clientEvidence, readText);
  const cases = specCases.map(({ id, section }) => ({
    id,
    section,
    engine: filesNaming(engine, id),
    client: filesNaming(client, id),
  }));
  const known = new Set(specCases.map(({ id }) => id));
  return {
    name,
    total: cases.length,
    cases,
    missingEngine: cases
      .filter(({ engine: f }) => f.length === 0)
      .map(({ id }) => id),
    missingClient:
      clientEvidence.length === 0
        ? null
        : cases
            .filter(
              ({ id, client: f }) => f.length === 0 && !(id in unreachable),
            )
            .map(({ id }) => id),
    unreachable,
    unknownEngineIds: unknownIds(engine, known),
    unknownClientIds: unknownIds(client, known),
    duplicateIds: repeated(specCases.map(({ id }) => id)),
  };
}
