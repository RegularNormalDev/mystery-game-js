// Spec drift: the names the prototype defines against the names the engine
// has. It compares names only; whether a function behaves as written is the
// reviewer's job and the case matrix's.
import { findDeclarations, identifiersIn } from "./engine-names.js";

/** @typedef {{ name: string, kind: string, from: string }} NamedBySpec */
/** @typedef {"exported" | "declared" | "mentioned" | "absent"} NameStatus */

/**
 * @param {NamedBySpec[]} specNames
 * @returns {{ name: string, kinds: string[], from: string[] }[]} One entry per
 *   name, with every kind and source that gave it.
 */
function mergeNames(specNames) {
  const merged = new Map();
  for (const { name, kind, from } of specNames) {
    const entry = merged.get(name) ?? { name, kinds: [], from: [] };
    entry.kinds = [...new Set([...entry.kinds, kind])];
    entry.from = [...new Set([...entry.from, from])];
    merged.set(name, entry);
  }
  return [...merged.values()];
}

/**
 * @param {{ name: string, kinds: string[] }} entry
 * @param {string} status
 * @returns {string | null} Why the name needs a reviewer's attention, or null.
 */
function attentionReason({ kinds }, status) {
  if (status === "absent") {
    return "absent from the engine";
  }
  const isFunction = kinds.includes("function");
  return isFunction && status === "mentioned"
    ? "a function the engine never declares"
    : null;
}

/**
 * @example
 * compareNames({ specNames, indexExports: ["a"], sources, openPoints: [] }).attention; // []
 *
 * @param {object} input
 * @param {NamedBySpec[]} input.specNames Names from the pseudocode and the vocabulary.
 * @param {string[]} input.indexExports The package's public API.
 * @param {{ path: string, text: string }[]} input.sources The engine's code.
 * @param {string[]} input.openPoints Names the vocabulary already lists as open.
 * @returns {{
 *   names: { name: string, kinds: string[], from: string[], status: NameStatus, openPoint: boolean }[],
 *   publicNotInSpec: { name: string, openPoint: boolean }[],
 *   attention: { name: string, reason: string }[],
 * }}
 */
export function compareNames({ specNames, indexExports, sources, openPoints }) {
  const exported = new Set(indexExports);
  const declared = new Set(
    sources.flatMap(({ text }) => [...findDeclarations(text)]),
  );
  const mentioned = new Set(
    sources.flatMap(({ text }) => [...identifiersIn(text)]),
  );
  const open = new Set(openPoints);
  const statusOf = (name) => {
    const found = [
      [exported, "exported"],
      [declared, "declared"],
      [mentioned, "mentioned"],
    ].find(([set]) => set.has(name));
    return found?.[1] ?? "absent";
  };
  const names = mergeNames(specNames).map((entry) => ({
    ...entry,
    status: statusOf(entry.name),
    openPoint: open.has(entry.name),
  }));
  const inSpec = new Set(names.map(({ name }) => name));
  return {
    names,
    publicNotInSpec: indexExports
      .filter((name) => !inSpec.has(name))
      .map((name) => ({ name, openPoint: open.has(name) })),
    attention: names
      .map((entry) => ({
        name: entry.name,
        reason: attentionReason(entry, entry.status),
      }))
      .filter(({ reason }) => reason !== null),
  };
}
