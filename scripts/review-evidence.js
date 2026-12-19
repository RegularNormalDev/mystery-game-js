#!/usr/bin/env node
// Collects the facts an independent reviewer needs, with no AI involved: the
// same files give the same output. Writes results/review-evidence.json and
// prints a short summary.
//
// Usage: node scripts/review-evidence.js
import { spawnSync } from "node:child_process";
import {
  existsSync,
  mkdirSync,
  readFileSync,
  rmSync,
  writeFileSync,
} from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

import {
  caseMatrix,
  driftEvidence,
  textReader,
  vocabularyEvidence,
} from "./review-evidence/collect.js";
import { checkPlan, resultFiles } from "./review-evidence/check-plan.js";
import { reportsEvidence } from "./review-evidence/reports.js";
import {
  currentFingerprint,
  workingTreeFiles,
} from "./review-evidence/working-tree.js";

const ROOT = join(dirname(fileURLToPath(import.meta.url)), "..");
const OUTPUT = join(ROOT, "results", "review-evidence.json");

/**
 * Runs each check and records only its exit code. The tools write their own
 * result files, which `reportsEvidence` reads.
 *
 * @param {{ skipE2e: boolean }} options
 * @returns {{ name: string, command: string, exitCode: number | null }[]}
 */
function runChecks(options) {
  resultFiles().forEach((file) => rmSync(join(ROOT, file), { force: true }));
  mkdirSync(join(ROOT, "results"), { recursive: true });
  const files = workingTreeFiles(ROOT).filter((path) =>
    existsSync(join(ROOT, path)),
  );
  return checkPlan({ ...options, files }).map(
    ({ name, command, args, env }) => {
      process.stdout.write(`running ${name}...\n`);
      const { status } = spawnSync(command, args, {
        cwd: ROOT,
        env: { ...process.env, ...env },
        stdio: "ignore",
      });
      return { name, command: [command, ...args].join(" "), exitCode: status };
    },
  );
}

/**
 * @param {string} path Relative to the repository root.
 * @returns {string | null} The file's text, or null when it does not exist.
 */
function readOrNullText(path) {
  try {
    return readFileSync(join(ROOT, path), "utf8");
  } catch {
    return null;
  }
}

/**
 * @param {import("./review-evidence/matrix.js").ModuleMatrix} module
 * @returns {string} One line for the console.
 */
function matrixLine({ name, total, missingEngine, missingClient }) {
  const client =
    missingClient === null
      ? "no client evidence"
      : `${missingClient.length} without client evidence`;
  return `${name}: ${total} cases, ${missingEngine.length} without an engine test, ${client}`;
}

/**
 * @param {{ termsChecked: number, bannedWords: { signal: string }[] }} vocabulary
 * @returns {string} One line for the console.
 */
function vocabularyLine({ termsChecked, bannedWords }) {
  const count = (signal) =>
    bannedWords.filter((word) => word.signal === signal).length;
  return `vocabulary: ${termsChecked} terms; banned words used: ${count("introduced")} introduced by the code, ${count("shared")} shared with the prototype, ${count("contested")} contested`;
}

/**
 * @param {ReturnType<typeof driftEvidence>} drift
 * @returns {string} One line for the console.
 */
function driftLine({ names, publicNotInSpec, attention }) {
  return `spec drift: ${names.length} spec names, ${attention.length} need attention, ${publicNotInSpec.length} public exports the prototype never names`;
}

/**
 * @param {{ name: string, exitCode: number | null }[]} checks
 * @param {{ e2e: { modules: { module: string, total: number, passed: number }[] } | null }} reports
 * @returns {string} One line for the console.
 */
function checksLine(checks, { e2e }) {
  const results = checks
    .map(({ name, exitCode }) => `${name} ${exitCode === 0 ? "ok" : "FAILED"}`)
    .join(", ");
  const modules = (e2e?.modules ?? [])
    .map(({ module, total, passed }) => `${module} ${passed}/${total}`)
    .join(", ");
  return `checks: ${results}; e2e evidence: ${modules || "not run"}`;
}

const config = JSON.parse(textReader(ROOT)("review/modules.json"));
const skipE2e = process.argv.includes("--skip-e2e");
const evidence = {
  fingerprint: currentFingerprint(ROOT),
  caseMatrix: caseMatrix(ROOT, config),
  vocabulary: vocabularyEvidence(ROOT, config),
  drift: driftEvidence(ROOT, config),
  checks: runChecks({ skipE2e }),
};
evidence.reports = reportsEvidence(
  readOrNullText,
  config.modules.map(({ name }) => name),
);
mkdirSync(dirname(OUTPUT), { recursive: true });
writeFileSync(OUTPUT, `${JSON.stringify(evidence, null, 2)}\n`);
const lines = [
  ...evidence.caseMatrix.map(matrixLine),
  vocabularyLine(evidence.vocabulary),
  driftLine(evidence.drift),
  checksLine(evidence.checks, evidence.reports),
  `fingerprint ${evidence.fingerprint} -> results/review-evidence.json`,
];
process.stdout.write(`${lines.join("\n")}\n`);
