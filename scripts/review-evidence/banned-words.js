// Finds the words the vocabulary says not to use. It reports where they
// appear and how much weight to give each hit; it does not decide. A word can
// be banned for one term and still be part of another vocabulary name (deal is
// banned for Partition, yet dealPlayerSets is a name), and the prototype may
// use it too, so the reviewer judges each one.
import { containsPhrase, splitWords } from "./words.js";

const SNIPPET_LENGTH = 160;

/** @typedef {{ path: string, text: string }} SourceFile */
/** @typedef {{ path: string, line: number, text: string }} Hit */
/**
 * @typedef {object} BannedWordFinding
 * @property {string} term The term the word is banned for.
 * @property {string} phrase
 * @property {boolean} contested True when a vocabulary term or name contains
 *   the phrase, so a hit may be correct use of the other term.
 * @property {number} prototypeUses Lines of the prototype that use the phrase.
 * @property {Hit[]} hits
 */

/**
 * @param {SourceFile[]} sources
 * @returns {{ path: string, line: number, text: string, words: string[] }[]}
 */
function indexLines(sources) {
  return sources.flatMap(({ path, text }) =>
    text.split("\n").map((content, index) => ({
      path,
      line: index + 1,
      text: content.trim().slice(0, SNIPPET_LENGTH),
      words: splitWords(content),
    })),
  );
}

/**
 * @param {import("./vocabulary.js").VocabularyTerm[]} terms
 * @returns {string[][]} Every term and pseudocode name, as words.
 */
function vocabularyNames(terms) {
  return terms.flatMap(({ term, pseudocode }) =>
    [term, ...pseudocode].map(splitWords),
  );
}

/**
 * @example
 * findBannedWords(parseVocabulary(text), [{ path: "a.js", text: "const deck;" }], [])[0].phrase; // "deck"
 *
 * @param {{ terms: import("./vocabulary.js").VocabularyTerm[] }} vocabulary
 * @param {SourceFile[]} sources The code and texts to check.
 * @param {SourceFile[]} prototypeSources The prototype, to see whether it uses
 *   the word itself.
 * @returns {BannedWordFinding[]} Only the banned words that a source uses.
 */
export function findBannedWords(vocabulary, sources, prototypeSources) {
  const lines = indexLines(sources);
  const prototypeLines = indexLines(prototypeSources);
  const names = vocabularyNames(vocabulary.terms);
  return vocabulary.terms
    .flatMap(({ term, doNotUse }) =>
      doNotUse.map((phrase) => ({ term, phrase })),
    )
    .map(({ term, phrase }) => {
      const words = splitWords(phrase);
      const uses = (list) =>
        list.filter((line) => containsPhrase(line.words, words));
      return {
        term,
        phrase,
        contested: names.some((name) => containsPhrase(name, words)),
        prototypeUses: uses(prototypeLines).length,
        hits: uses(lines).map(({ path, line, text }) => ({ path, line, text })),
      };
    })
    .filter(({ hits }) => hits.length > 0);
}

const SIGNAL_ORDER = ["introduced", "shared", "contested"];

/**
 * @param {BannedWordFinding} finding
 * @returns {"introduced" | "shared" | "contested"} Contested: part of another
 *   vocabulary name, so most hits are correct. Introduced: the code uses the
 *   word and the prototype never does. Shared: the prototype uses it too.
 */
function signalOf({ contested, prototypeUses }) {
  if (contested) {
    return "contested";
  }
  return prototypeUses === 0 ? "introduced" : "shared";
}

/**
 * @example
 * rankFindings(findings)[0].signal; // "introduced"
 *
 * @param {BannedWordFinding[]} findings
 * @returns {(Omit<BannedWordFinding, "hits"> & { signal: string, hitCount: number, hits: Hit[] })[]}
 *   Most telling first. A contested finding keeps only its count: the hits
 *   are mostly correct use of the other term, and a reviewer can search for
 *   them. Other findings keep every hit.
 */
export function rankFindings(findings) {
  return findings
    .map((finding) => {
      const signal = signalOf(finding);
      const hits = signal === "contested" ? [] : finding.hits;
      return { ...finding, signal, hitCount: finding.hits.length, hits };
    })
    .sort(
      (a, b) =>
        SIGNAL_ORDER.indexOf(a.signal) - SIGNAL_ORDER.indexOf(b.signal) ||
        b.hitCount - a.hitCount,
    );
}
