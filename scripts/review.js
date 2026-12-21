#!/usr/bin/env node
// Runs the independent review: collects the evidence (unless it is already
// fresh), then starts the reviewer as a new process with the review prompt, and
// saves its report to results/review.md. The report is tied to the code by a
// fingerprint that this script writes, not the reviewer.
//
// Usage: node scripts/review.js [--refresh] [--skip-e2e]
//   --refresh   collect the evidence again even if it is fresh
//   --skip-e2e  leave the end-to-end tests out of the evidence
import { spawnSync } from "node:child_process";
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

import { buildPrompt } from "./review/prompt.js";
import {
  describeStatus,
  extractReport,
  reportStatus,
  stampReport,
  validateReport,
} from "./review/report.js";
import { runReviewer } from "./review/run-reviewer.js";
import {
  createSnapshot,
  removeSnapshot,
  snapshotChanged,
} from "./review/snapshot.js";
import { currentFingerprint } from "./review-evidence/working-tree.js";

const ROOT = join(dirname(fileURLToPath(import.meta.url)), "..");
const EVIDENCE = "results/review-evidence.json";
const REPORT = join(ROOT, "results", "review.md");
const INVALID_REPORT = join(ROOT, "results", "review-invalid.md");

/**
 * @param {string} path Relative to the repository root.
 * @returns {string}
 */
function readText(path) {
  return readFileSync(join(ROOT, path), "utf8");
}

/**
 * @returns {string | null} The fingerprint of the saved evidence, or null.
 */
function evidenceFingerprint() {
  try {
    return JSON.parse(readText(EVIDENCE)).fingerprint;
  } catch {
    return null;
  }
}

/**
 * Collects the evidence again unless the saved one belongs to the code as it is.
 *
 * @param {string[]} flags
 * @returns {void}
 * @throws {Error} When the evidence script fails.
 */
function ensureEvidence(flags) {
  if (
    !flags.includes("--refresh") &&
    evidenceFingerprint() === currentFingerprint(ROOT)
  ) {
    process.stdout.write("evidence is fresh, reusing it\n");
    return;
  }
  const passThrough = flags.filter((flag) => flag === "--skip-e2e");
  const { status } = spawnSync(
    process.execPath,
    [join(ROOT, "scripts", "review-evidence.js"), ...passThrough],
    { cwd: ROOT, stdio: "inherit" },
  );
  if (status !== 0) {
    throw new Error("the evidence script failed");
  }
}

/**
 * @param {string} text
 * @param {string} reason
 * @param {{ reviewer: string, model: string, fingerprint: string }} [meta]
 * @returns {never} Saves the output for inspection and stops.
 * @throws {Error} Always.
 */
function rejectOutput(text, reason, meta) {
  const header = meta
    ? `<!-- review rejected: reviewer=${meta.reviewer} model=${meta.model} fingerprint=${meta.fingerprint} reason=${reason.replace(/-->/g, "")} -->\n\n`
    : "";
  writeFileSync(INVALID_REPORT, header + text);
  throw new Error(
    `${reason}. The reviewer's output is in results/review-invalid.md`,
  );
}

/**
 * Runs the reviewer in a throwaway copy of the repository, so nothing it does
 * can reach the real files.
 *
 * @param {{ name?: string, command: string }} config
 * @param {string} prompt
 * @param {string} fingerprint The code's fingerprint before the run.
 * @param {{ reviewer: string, model: string, fingerprint: string }} meta
 * @returns {string} The report, after the preamble is dropped.
 * @throws {Error} When the reviewer fails or changed the real files.
 */
function askReviewer(config, prompt, fingerprint, meta) {
  const snapshot = createSnapshot(ROOT, [EVIDENCE]);
  try {
    const { exitCode, output } = runReviewer(config, prompt, snapshot.dir);
    if (currentFingerprint(ROOT) !== fingerprint) {
      rejectOutput(
        output,
        "the reviewer changed the repository's files, so its report cannot be trusted",
        meta,
      );
    }
    if (exitCode !== 0) {
      rejectOutput(output, `the reviewer exited with code ${exitCode}`, meta);
    }
    if (snapshotChanged(snapshot)) {
      process.stdout.write(
        "note: the reviewer changed files in its own copy; the copy is discarded\n",
      );
    }
    return extractReport(output);
  } finally {
    removeSnapshot(snapshot);
  }
}

/**
 * @param {string[]} flags
 * @returns {void}
 * @throws {Error} When the review cannot be completed.
 */
function main(flags) {
  const config = JSON.parse(readText("review/reviewer.json"));
  if (config.command === "") {
    throw new Error(`No reviewer is configured. ${config.setup}`);
  }
  mkdirSync(join(ROOT, "results"), { recursive: true });
  ensureEvidence(flags);
  const fingerprint = currentFingerprint(ROOT);
  if (evidenceFingerprint() !== fingerprint) {
    throw new Error(
      "the code changed while the evidence was collected; run again",
    );
  }
  const reviewer = config.name ?? config.command;
  const model = config.model ?? "default (not set)";
  const meta = { reviewer, model, fingerprint };
  const prompt = buildPrompt(readText("review/reviewer-prompt.md"), {
    fingerprint,
    evidencePath: EVIDENCE,
  });
  process.stdout.write(
    `asking the reviewer (${reviewer}, model: ${model}) in a copy of the repository, a new process...\n`,
  );
  const report = askReviewer(config, prompt, fingerprint, meta);
  const { valid, problems } = validateReport(report);
  if (!valid) {
    rejectOutput(
      report,
      `the report is not valid (${problems.join("; ")})`,
      meta,
    );
  }
  writeFileSync(
    REPORT,
    stampReport(report, { fingerprint, reviewer, model: config.model }),
  );
  process.stdout.write(
    `${describeStatus(reportStatus(readText("results/review.md"), fingerprint))}\n`,
  );
}

try {
  main(process.argv.slice(2));
} catch (error) {
  process.stderr.write(`${error.message}\n`);
  process.exitCode = 1;
}
