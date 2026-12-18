// The names the pseudocode defines: records and functions written inside its
// code fences.

/** @typedef {{ name: string, kind: "function" | "record" }} SpecName */

const DEFINITION = /^\s*(function|record)\s+([A-Za-z_]\w*)/;
const FENCE = "```";

/**
 * @example
 * parseSpecNames("```\nfunction createSubset(g):\n```"); // [{ name: "createSubset", kind: "function" }]
 *
 * @param {string} markdown A prototype module file.
 * @returns {SpecName[]} Each name once, in document order. Text outside code
 *   fences is prose and is not read.
 */
export function parseSpecNames(markdown) {
  const found = [];
  let inFence = false;
  for (const line of markdown.split("\n")) {
    if (line.startsWith(FENCE)) {
      inFence = !inFence;
      continue;
    }
    const match = inFence ? line.match(DEFINITION) : null;
    if (match && !found.some(({ name }) => name === match[2])) {
      found.push({ name: match[2], kind: match[1] });
    }
  }
  return found;
}
