import assert from "node:assert/strict";
import { describe, test } from "node:test";

import { parseSpecCases } from "../review-evidence/cases.js";
import { treeFingerprint } from "../review-evidence/fingerprint.js";
import { buildMatrix } from "../review-evidence/matrix.js";
import { findCaseReferences } from "../review-evidence/references.js";

const SPEC = `# Module

## 2. Domain rules

| Set | Meaning |
|---|---|
| \`GlobalItemSet\` | Not a case. |

## 3. Test cases

### 3.1 Results

| # | Given | When | Then |
|---|---|---|---|
| T1 | a | b | c |
| T2 | a | b | c |

### 3.2 Invalid input

| # | Given | When | Then |
|---|---|---|---|
| I1 | a | b | c |
| GI2 | a | b | c |
`;

describe("parseSpecCases", () => {
  test("reads the case rows with the section they are under", () => {
    assert.deepEqual(parseSpecCases(SPEC), [
      { id: "T1", section: "3.1 Results" },
      { id: "T2", section: "3.1 Results" },
      { id: "I1", section: "3.2 Invalid input" },
      { id: "GI2", section: "3.2 Invalid input" },
    ]);
  });

  test("ignores table rows whose first cell is not a case ID", () => {
    assert.deepEqual(parseSpecCases("| Set | x |\n|---|---|\n| T | y |\n"), []);
  });
});

describe("findCaseReferences", () => {
  test("finds IDs at the start of a quoted test name, in arrays and as a bare id", () => {
    const source = `
      test("T1 the smallest subset", () => {});
      ["I3 an empty subset", { size: 0 }],
      { id: "GI4", title: "x" },
      oneRun('P1', "a precondition", "args"),
      it(\`W2: a template\`, () => {});
    `;
    assert.deepEqual([...findCaseReferences(source)].sort(), [
      "GI4",
      "I3",
      "P1",
      "T1",
      "W2",
    ]);
  });

  test("ignores IDs in comments, in the middle of text and inside longer words", () => {
    const source = `
      // T1 is in a comment
      test("the T2 case", () => {});
      test("ABC3 something", () => {});
      test("T4x something", () => {});
    `;
    assert.deepEqual([...findCaseReferences(source)], []);
  });
});

describe("buildMatrix", () => {
  const files = {
    "spec.md": SPEC,
    "engine.test.js":
      'test("T1 a", () => {}); test("I1 b", () => {}); test("X9 z", () => {});',
    "client.spec.js":
      'oneRun("T1", "a"); oneRun("T2", "b"); oneRun("Z1", "c");',
  };
  const readText = (path) => {
    if (!(path in files)) {
      throw new Error(`no file ${path}`);
    }
    return files[path];
  };
  const module = {
    name: "demo",
    spec: "spec.md",
    engineTests: ["engine.test.js"],
    clientEvidence: ["client.spec.js"],
  };
  const build = (override = {}) =>
    buildMatrix([{ ...module, ...override }], readText)[0];

  test("each case lists the engine and client files that name it", () => {
    const [t1, t2] = build().cases;
    assert.deepEqual(t1, {
      id: "T1",
      section: "3.1 Results",
      engine: ["engine.test.js"],
      client: ["client.spec.js"],
    });
    assert.deepEqual(t2.engine, []);
    assert.deepEqual(t2.client, ["client.spec.js"]);
  });

  test("lists the cases that no engine test or client evidence names", () => {
    const result = build();
    assert.equal(result.total, 4);
    assert.deepEqual(result.missingEngine, ["T2", "GI2"]);
    assert.deepEqual(result.missingClient, ["I1", "GI2"]);
  });

  test("lists the IDs a test names that the prototype does not have", () => {
    const result = build();
    assert.deepEqual(result.unknownEngineIds, ["X9"]);
    assert.deepEqual(result.unknownClientIds, ["Z1"]);
  });

  test("a case declared unreachable from the client is not missing, and keeps its reason", () => {
    const result = build({
      clientUnreachable: { GI2: "no command builds it" },
    });
    assert.deepEqual(result.missingClient, ["I1"]);
    assert.deepEqual(result.unreachable, { GI2: "no command builds it" });
  });

  test("a module with no client evidence does not expect any", () => {
    const result = build({ clientEvidence: [] });
    assert.equal(result.missingClient, null);
    assert.deepEqual(result.unknownClientIds, []);
  });

  test("a case ID that appears twice in the prototype is reported", () => {
    const twice = SPEC + "| T1 | again | b | c |\n";
    const result = buildMatrix([module], (path) =>
      path === "spec.md" ? twice : readText(path),
    )[0];
    assert.deepEqual(result.duplicateIds, ["T1"]);
  });

  test("a listed file that does not exist is an error, not a gap", () => {
    assert.throws(
      () => build({ engineTests: ["gone.test.js"] }),
      /gone\.test\.js/,
    );
  });
});

describe("treeFingerprint", () => {
  const files = { "a.js": "one", "b.js": "two" };
  const read = (path) => files[path];

  test("is the same for the same files and changes with any content or path", () => {
    const base = treeFingerprint(["a.js", "b.js"], read, "x");
    assert.equal(treeFingerprint(["b.js", "a.js"], read, "x"), base);
    assert.notEqual(
      treeFingerprint(["a.js", "b.js"], (p) => files[p] + "!", "x"),
      base,
    );
    assert.notEqual(treeFingerprint(["a.js"], read, "x"), base);
    assert.notEqual(treeFingerprint(["a.js", "b.js"], read, "y"), base);
  });

  test("skips a file that cannot be read, such as a deleted one or a folder", () => {
    const readOrNull = (path) => (path === "b.js" ? null : files[path]);
    assert.equal(
      treeFingerprint(["a.js", "b.js"], readOrNull, ""),
      treeFingerprint(["a.js"], read, ""),
    );
  });
});
