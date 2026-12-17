// Debugging output is structured JSON on stderr, so it never mixes with the
// plain text a player reads on stdout.

/** @typedef {(event: string, fields?: Record<string, unknown>) => void} DebugLog */

/**
 * @example
 * const debugLog = createDebugLog(true, (line) => process.stderr.write(line));
 * debugLog("scenario.result", { status: "Completed" });
 *
 * @param {boolean} enabled
 * @param {(line: string) => void} writeLine
 * @returns {DebugLog} Does nothing when not enabled.
 */
export function createDebugLog(enabled, writeLine) {
  if (!enabled) {
    return () => {};
  }
  return (event, fields = {}) => {
    const entry = { time: new Date().toISOString(), event, ...fields };
    writeLine(`${JSON.stringify(entry)}\n`);
  };
}
