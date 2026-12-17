import assert from "node:assert/strict";
import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, test } from "node:test";
import { fileURLToPath } from "node:url";

import { allTextKeys, rawText, text } from "../../../src/shared/texts.js";

const SOURCE_DIRECTORY = fileURLToPath(
  new URL("../../../src", import.meta.url),
);
const MIN_SENTENCE_LENGTH = 12;

/**
 * @param {string} directory
 * @returns {string[]} Every .js file below it.
 */
function sourceFiles(directory) {
  return readdirSync(directory, { withFileTypes: true }).flatMap((entry) => {
    const path = join(directory, entry.name);
    if (entry.isDirectory()) {
      return sourceFiles(path);
    }
    return entry.name.endsWith(".js") ? [path] : [];
  });
}

/**
 * @param {string} source
 * @returns {string} The code, without its comment lines.
 */
function withoutComments(source) {
  return source
    .split("\n")
    .filter((line) => !/^\s*(\/\*|\*|\/\/)/.test(line))
    .join("\n");
}

const sourceText = sourceFiles(SOURCE_DIRECTORY)
  .filter((file) => !file.endsWith("texts.js"))
  .map((file) => withoutComments(readFileSync(file, "utf8")))
  .join("\n");

/**
 * @param {string} key
 * @returns {string[]} The pieces of text of one key (a list is several lines).
 */
function pieces(key) {
  const value = rawText(key);
  return Array.isArray(value) ? value : [value];
}

describe("text", () => {
  test("returns a fixed text", () => {
    assert.equal(text("menu.exit"), "Exit");
  });

  test("fills named values", () => {
    assert.equal(
      text("finalAnswer.winner", { position: 2 }),
      "Winner: player 2",
    );
  });

  test("a vocabulary term is spelled once and spliced in", () => {
    assert.equal(
      text("play.globalItemSet", { items: "1 2 3" }),
      "Global Item Set: 1 2 3",
    );
  });

  test("a list of lines is joined by newlines", () => {
    assert.ok(text("help").startsWith("Commands:\n  play-final-answer"));
  });

  test("a missing key throws", () => {
    assert.throws(() => text("menu.nothing"), /no text "menu\.nothing"/);
  });

  test("a missing value throws", () => {
    assert.throws(
      () => text("finalAnswer.winner"),
      /text "finalAnswer\.winner" needs a value for "position"/,
    );
  });

  test("a group is not a text", () => {
    assert.throws(() => text("menu"), /is a group/);
  });
});

describe("the texts file", () => {
  test("every key is used by the code", () => {
    const placeholders = allTextKeys().flatMap((key) => pieces(key));
    for (const key of allTextKeys()) {
      const used =
        sourceText.includes(`"${key}"`) ||
        placeholders.some((piece) => piece.includes(`{${key}}`));
      assert.ok(used, `unused text "${key}"`);
    }
  });

  test("every text the code asks for exists", () => {
    const asked = [...sourceText.matchAll(/\btext\(\s*"([^"]+)"/g)];
    assert.ok(asked.length > 0);
    for (const [, key] of asked) {
      assert.ok(allTextKeys().includes(key), `missing text "${key}"`);
    }
  });

  test("no sentence of the file is also written in the code", () => {
    for (const key of allTextKeys()) {
      for (const piece of pieces(key)) {
        if (piece.length >= MIN_SENTENCE_LENGTH && !piece.includes("{")) {
          assert.ok(
            !sourceText.includes(piece),
            `"${piece}" is still written in src (${key})`,
          );
        }
      }
    }
  });
});
