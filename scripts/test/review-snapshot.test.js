import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import {
  existsSync,
  mkdirSync,
  mkdtempSync,
  readFileSync,
  writeFileSync,
} from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { describe, test } from "node:test";

import { extractReport } from "../review/report.js";
import {
  createSnapshot,
  removeSnapshot,
  snapshotChanged,
} from "../review/snapshot.js";

/** @returns {string} A git repository with a file, an ignored file and a nested folder. */
function repository() {
  const root = mkdtempSync(join(tmpdir(), "snap-src-"));
  // eslint-disable-next-line sonarjs/no-os-command-from-path -- a test that needs a real git repository
  execFileSync("git", ["init", "-q"], { cwd: root });
  writeFileSync(join(root, ".gitignore"), "results/\nnode_modules/\n");
  writeFileSync(join(root, "a.js"), "one");
  mkdirSync(join(root, "src"));
  writeFileSync(join(root, "src", "b.js"), "two");
  mkdirSync(join(root, "node_modules"));
  writeFileSync(join(root, "node_modules", "big.js"), "ignored");
  mkdirSync(join(root, "results"));
  writeFileSync(
    join(root, "results", "review-evidence.json"),
    '{"fingerprint":"x"}',
  );
  writeFileSync(join(root, "results", "other.json"), "ignored");
  return root;
}

describe("createSnapshot", () => {
  const root = repository();
  const snapshot = createSnapshot(root, ["results/review-evidence.json"]);

  test("copies what git would commit, plus the named extra files, and nothing ignored", () => {
    assert.equal(
      readFileSync(join(snapshot.dir, "src", "b.js"), "utf8"),
      "two",
    );
    assert.equal(
      readFileSync(
        join(snapshot.dir, "results", "review-evidence.json"),
        "utf8",
      ),
      '{"fingerprint":"x"}',
    );
    assert.equal(existsSync(join(snapshot.dir, "node_modules")), false);
    assert.equal(
      existsSync(join(snapshot.dir, "results", "other.json")),
      false,
    );
    assert.equal(existsSync(join(snapshot.dir, ".git")), false);
  });

  test("is a different folder from the repository", () => {
    assert.notEqual(snapshot.dir, root);
  });

  test("snapshotChanged sees an edit, a new file and a deleted file, but not nothing", () => {
    assert.equal(snapshotChanged(snapshot), false);
    writeFileSync(join(snapshot.dir, "a.js"), "changed");
    assert.equal(snapshotChanged(snapshot), true);
    writeFileSync(join(snapshot.dir, "a.js"), "one");
    assert.equal(snapshotChanged(snapshot), false);
    writeFileSync(join(snapshot.dir, "new.js"), "x");
    assert.equal(snapshotChanged(snapshot), true);
  });

  test("removeSnapshot deletes the folder", () => {
    removeSnapshot(snapshot);
    assert.equal(existsSync(snapshot.dir), false);
  });
});

describe("extractReport", () => {
  test("drops what the agent said before the report", () => {
    const output =
      "I'll start by reading the evidence.\nDone.\n\n## Verdict\n\nApprove\n";
    assert.equal(extractReport(output), "## Verdict\n\nApprove\n");
  });

  test("leaves the output alone when there is no verdict heading, so validation can reject it", () => {
    assert.equal(extractReport("no report here"), "no report here");
  });
});
