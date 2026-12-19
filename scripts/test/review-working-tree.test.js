import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { mkdirSync, mkdtempSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { describe, test } from "node:test";

import {
  currentFingerprint,
  workingTreeFiles,
} from "../review-evidence/working-tree.js";

/** @returns {string} A new git repository with one file and one ignored file. */
function repository() {
  const root = mkdtempSync(join(tmpdir(), "tree-"));
  // eslint-disable-next-line sonarjs/no-os-command-from-path -- a test that needs a real git repository
  execFileSync("git", ["init", "-q"], { cwd: root });
  writeFileSync(join(root, ".gitignore"), "results/\n");
  writeFileSync(join(root, "a.js"), "one");
  return root;
}

describe("working tree", () => {
  test("lists the files git would commit, new ones included, ignored ones not", () => {
    const root = repository();
    mkdirSync(join(root, "results"));
    writeFileSync(join(root, "results", "out.json"), "{}");
    assert.deepEqual(workingTreeFiles(root).sort(), [".gitignore", "a.js"]);
  });

  test("the fingerprint changes with a file's content, and not with an ignored file", () => {
    const root = repository();
    const before = currentFingerprint(root);
    mkdirSync(join(root, "results"));
    writeFileSync(join(root, "results", "out.json"), "{}");
    assert.equal(currentFingerprint(root), before);
    writeFileSync(join(root, "a.js"), "two");
    assert.notEqual(currentFingerprint(root), before);
  });
});
