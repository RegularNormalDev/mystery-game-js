// The full instructions given to the reviewer: the fixed rules plus what
// belongs to this run.

/**
 * @example
 * buildPrompt("Rules", { fingerprint: "ab12", evidencePath: "results/e.json" }).includes("ab12"); // true
 *
 * @param {string} basePrompt The text of review/reviewer-prompt.md.
 * @param {{ fingerprint: string, evidencePath: string }} run
 * @returns {string}
 */
export function buildPrompt(basePrompt, { fingerprint, evidencePath }) {
  return [
    basePrompt.trimEnd(),
    "",
    "## This run",
    "",
    `- Code fingerprint: ${fingerprint}`,
    `- Evidence file: ${evidencePath}`,
    "",
  ].join("\n");
}
