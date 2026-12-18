// A short hash of the files a review looked at, so a later step can tell that
// the code changed after the review.
import { createHash } from "node:crypto";

const FINGERPRINT_LENGTH = 12;

/**
 * @example
 * treeFingerprint(["a.js"], () => "one", ""); // "3f2c9a1b7d40"
 *
 * @param {string[]} paths Every file of the working tree.
 * @param {(path: string) => string | Buffer | null} readContent Null for a
 *   file that cannot be read, such as a deleted one or a folder: it is skipped.
 * @param {string} extra Anything else the review depends on, such as the
 *   prototype's commit.
 * @returns {string} The same for the same files, paths and extra text.
 */
export function treeFingerprint(paths, readContent, extra) {
  const hash = createHash("sha256").update(extra).update("\0");
  for (const path of [...paths].sort()) {
    const content = readContent(path);
    if (content !== null) {
      hash.update(path).update("\0").update(content).update("\0");
    }
  }
  return hash.digest("hex").slice(0, FINGERPRINT_LENGTH);
}
