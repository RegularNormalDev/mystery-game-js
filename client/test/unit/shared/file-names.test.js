import assert from "node:assert/strict";
import { readdirSync } from "node:fs";
import { describe, test } from "node:test";
import { fileURLToPath } from "node:url";

const SOURCE_DIRECTORY = fileURLToPath(
  new URL("../../../src", import.meta.url),
);

describe("source file names", () => {
  test("no two files in src share a name", () => {
    const names = readdirSync(SOURCE_DIRECTORY, {
      recursive: true,
      withFileTypes: true,
    })
      .filter((entry) => entry.isFile())
      .map((entry) => entry.name);

    const repeated = names.filter((name, index) => names.indexOf(name) < index);

    assert.deepEqual(repeated, []);
  });
});
