// A throwaway copy of the repository for the reviewer to work in, so nothing
// it changes can reach the real files, whatever the agent's own permissions.
import {
  cpSync,
  existsSync,
  mkdirSync,
  mkdtempSync,
  readFileSync,
  readdirSync,
  rmSync,
} from "node:fs";
import { tmpdir } from "node:os";
import { basename, dirname, join } from "node:path";

import { treeFingerprint } from "../review-evidence/fingerprint.js";
import { workingTreeFiles } from "../review-evidence/working-tree.js";

/** @typedef {{ dir: string, hash: string }} Snapshot */

/**
 * @param {string} dir
 * @returns {string[]} Every file under `dir`, relative, without .git.
 */
function allFiles(dir) {
  return readdirSync(dir, { recursive: true, withFileTypes: true })
    .filter((entry) => entry.isFile())
    .map((entry) => join(entry.parentPath, entry.name).slice(dir.length + 1))
    .filter((path) => !path.split("/").includes(".git"));
}

/**
 * @param {string} dir
 * @returns {string} A hash of every file's path and content.
 */
function hashOf(dir) {
  return treeFingerprint(
    allFiles(dir),
    (path) => readFileSync(join(dir, path)),
    "",
  );
}

/**
 * @example
 * createSnapshot("/repo", ["results/review-evidence.json"]).dir; // "/tmp/review-1a2b3c"
 *
 * @param {string} root The repository root.
 * @param {string[]} extraFiles Ignored files the reviewer needs, such as the
 *   evidence file.
 * @returns {Snapshot} A copy of what git would commit, plus the extra files.
 *   The prototype folder is copied too; .git is not.
 */
export function createSnapshot(root, extraFiles) {
  const dir = mkdtempSync(join(tmpdir(), "review-"));
  const paths = [...workingTreeFiles(root), ...extraFiles];
  // A tracked file that was deleted in the working tree has nothing to copy.
  for (const path of paths.filter((item) => existsSync(join(root, item)))) {
    const target = join(dir, path);
    mkdirSync(dirname(target), { recursive: true });
    cpSync(join(root, path), target, {
      recursive: true,
      filter: (source) => basename(source) !== ".git",
    });
  }
  return { dir, hash: hashOf(dir) };
}

/**
 * @param {Snapshot} snapshot
 * @returns {boolean} True when a file was edited, added or deleted since the copy.
 */
export function snapshotChanged({ dir, hash }) {
  return hashOf(dir) !== hash;
}

/**
 * @param {Snapshot} snapshot
 * @returns {void}
 */
export function removeSnapshot({ dir }) {
  rmSync(dir, { recursive: true, force: true });
}
