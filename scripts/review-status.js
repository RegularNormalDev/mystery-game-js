#!/usr/bin/env node
// Says whether results/review.md can be relied on for the code as it is now.
// Exit code 0 only when the report is fresh, approves, and has no open question.
//
// Usage: node scripts/review-status.js
import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

import { describeStatus, reportStatus } from "./review/report.js";
import { currentFingerprint } from "./review-evidence/working-tree.js";

const ROOT = join(dirname(fileURLToPath(import.meta.url)), "..");

/**
 * @returns {string | null} The saved report, or null when there is none.
 */
function savedReport() {
  try {
    return readFileSync(join(ROOT, "results", "review.md"), "utf8");
  } catch {
    return null;
  }
}

const status = reportStatus(savedReport(), currentFingerprint(ROOT));
process.stdout.write(`${describeStatus(status)}\n`);
process.exitCode = status.ready ? 0 : 1;
