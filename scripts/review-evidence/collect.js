// Gathers each kind of evidence from the repository's files. Every part reads
// only files, so the same files give the same evidence.
import { readFileSync } from "node:fs";
import { join } from "node:path";

import { findBannedWords, rankFindings } from "./banned-words.js";
import { compareNames } from "./drift.js";
import { parseIndexExports } from "./engine-names.js";
import { readSources } from "./files.js";
import { buildMatrix } from "./matrix.js";
import { parseSpecNames } from "./spec-names.js";
import { parseVocabulary } from "./vocabulary.js";

const IDENTIFIER_SHAPED = /^[A-Za-z_]\w*$/;

/**
 * @typedef {object} ReviewConfig The contents of review/modules.json.
 * @property {import("./matrix.js").ModuleConfig[]} modules
 * @property {{ file: string, scan: { folders: string[], extensions: string[] }, prototype: string }} vocabulary
 * @property {{ index: string, folders: string[] }} drift
 */

/**
 * @param {string} root The repository root.
 * @returns {(path: string) => string} Reads a file relative to the root.
 */
export function textReader(root) {
  return (path) => readFileSync(join(root, path), "utf8");
}

/**
 * @param {string} root
 * @param {ReviewConfig} config
 * @returns {import("./matrix.js").ModuleMatrix[]}
 */
export function caseMatrix(root, config) {
  return buildMatrix(config.modules, textReader(root));
}

/**
 * @param {string} root
 * @param {ReviewConfig} config
 * @returns {object} The banned words found, and what the vocabulary already
 *   admits is open.
 */
export function vocabularyEvidence(root, { vocabulary: settings }) {
  const vocabulary = parseVocabulary(textReader(root)(settings.file));
  const { folders, extensions } = settings.scan;
  const sources = readSources(root, folders, extensions);
  const prototypeSources = readSources(root, [settings.prototype], [".md"]);
  return {
    termsChecked: vocabulary.terms.length,
    openPoints: vocabulary.openPoints,
    bannedWords: rankFindings(
      findBannedWords(vocabulary, sources, prototypeSources),
    ),
  };
}

/**
 * @param {string} root
 * @param {ReviewConfig} config
 * @returns {ReturnType<typeof compareNames>} Spec names against engine names.
 */
export function driftEvidence(root, config) {
  const read = textReader(root);
  const vocabulary = parseVocabulary(read(config.vocabulary.file));
  const fromPseudocode = config.modules.flatMap(({ name, spec }) =>
    parseSpecNames(read(spec)).map((entry) => ({ ...entry, from: name })),
  );
  const fromVocabulary = vocabulary.terms
    .flatMap(({ pseudocode }) => pseudocode)
    .filter((name) => IDENTIFIER_SHAPED.test(name))
    .map((name) => ({ name, kind: "vocabulary", from: "vocabulary" }));
  return compareNames({
    specNames: [...fromPseudocode, ...fromVocabulary],
    indexExports: parseIndexExports(read(config.drift.index)),
    sources: readSources(root, config.drift.folders, [".js"]),
    openPoints: vocabulary.openPoints.map(({ name }) => name),
  });
}
