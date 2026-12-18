import assert from "node:assert/strict";
import { mkdirSync, mkdtempSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { describe, test } from "node:test";

import { readSources } from "../review-evidence/files.js";
import {
  findBannedWords,
  rankFindings,
} from "../review-evidence/banned-words.js";
import { splitWords } from "../review-evidence/words.js";
import { parseVocabulary } from "../review-evidence/vocabulary.js";

const VOCABULARY = `# Vocabulary

## Items and sets

| Term | Meaning | In pseudocode | Do not use | In Clue-like games |
|---|---|---|---|---|
| Partition | The split. | \`Partition\`, \`partitionItemSet\` | deal | |
| Player Set | Items held. | \`PlayerSet\`, \`dealPlayerSets\` | hand, hit list | hand |
| Item | One thing. | \`Item\` | | card |

## Words that are easy to confuse

| These | Difference |
|---|---|
| A and B | Not a term table. |

## Open naming points

Places where the rules are not followed.

| Name | Point |
|---|---|
| \`FinalAnswer\` | Used for two things. |
`;

describe("splitWords", () => {
  test("splits camelCase, PascalCase, kebab-case, snake_case and punctuation into lower-case words", () => {
    assert.deepEqual(splitWords("finalAnswerSet"), ["final", "answer", "set"]);
    assert.deepEqual(splitWords("InvalidFinalAnswer"), [
      "invalid",
      "final",
      "answer",
    ]);
    assert.deepEqual(splitWords("HTTPServer"), ["http", "server"]);
    assert.deepEqual(splitWords("player-set@1"), ["player", "set", "1"]);
    assert.deepEqual(splitWords("item_set, the Global Set."), [
      "item",
      "set",
      "the",
      "global",
      "set",
    ]);
  });
});

describe("parseVocabulary", () => {
  const vocabulary = parseVocabulary(VOCABULARY);

  test("reads each term with its pseudocode names and the words not to use", () => {
    assert.deepEqual(vocabulary.terms, [
      {
        term: "Partition",
        section: "Items and sets",
        pseudocode: ["Partition", "partitionItemSet"],
        doNotUse: ["deal"],
      },
      {
        term: "Player Set",
        section: "Items and sets",
        pseudocode: ["PlayerSet", "dealPlayerSets"],
        doNotUse: ["hand", "hit list"],
      },
      {
        term: "Item",
        section: "Items and sets",
        pseudocode: ["Item"],
        doNotUse: [],
      },
    ]);
  });

  test("reads the open naming points the vocabulary already knows", () => {
    assert.deepEqual(vocabulary.openPoints, [
      { name: "FinalAnswer", point: "Used for two things." },
    ]);
  });
});

describe("parseVocabulary with two tables under one heading", () => {
  test("keeps the tables apart", () => {
    const markdown = [
      "## One heading",
      "",
      "| Term | In pseudocode | Do not use |",
      "|---|---|---|",
      "| A | `a` | x |",
      "",
      "| Term | In pseudocode | Do not use |",
      "|---|---|---|",
      "| B | `b` | y |",
    ].join("\n");
    assert.deepEqual(
      parseVocabulary(markdown).terms.map(({ term }) => term),
      ["A", "B"],
    );
  });
});

describe("findBannedWords", () => {
  const vocabulary = parseVocabulary(VOCABULARY);
  const sources = [
    {
      path: "a.js",
      text: "function dealItems() {}\nconst hand = 1;\nfunction handle() {}\n// the hit list",
    },
  ];
  const prototypeSources = [
    { path: "p.md", text: "deal the cards\nnothing\nhand" },
  ];
  const found = findBannedWords(vocabulary, sources, prototypeSources);
  const entry = (phrase) => found.find((item) => item.phrase === phrase);

  test("finds a banned word in an identifier or in text, as a whole word only", () => {
    assert.deepEqual(entry("deal").hits, [
      { path: "a.js", line: 1, text: "function dealItems() {}" },
    ]);
    assert.deepEqual(entry("hand").hits, [
      { path: "a.js", line: 2, text: "const hand = 1;" },
    ]);
  });

  test("finds a banned phrase of several words", () => {
    assert.deepEqual(entry("hit list").hits, [
      { path: "a.js", line: 4, text: "// the hit list" },
    ]);
  });

  test("names the term the word is banned for", () => {
    assert.equal(entry("deal").term, "Partition");
    assert.equal(entry("hand").term, "Player Set");
  });

  test("marks a word as contested when a vocabulary name itself contains it", () => {
    assert.equal(entry("deal").contested, true);
    assert.equal(entry("hand").contested, false);
  });

  test("counts the lines of the prototype that use the word", () => {
    assert.equal(entry("deal").prototypeUses, 1);
    assert.equal(entry("hand").prototypeUses, 1);
    assert.equal(entry("hit list").prototypeUses, 0);
  });

  test("leaves out a banned word that no source uses", () => {
    const none = findBannedWords(
      vocabulary,
      [{ path: "b.js", text: "const x = 1;" }],
      [],
    );
    assert.deepEqual(none, []);
  });
});

describe("readSources", () => {
  test("reads the files with the wanted extensions, sorted, and skips node_modules", () => {
    const root = mkdtempSync(join(tmpdir(), "sources-"));
    mkdirSync(join(root, "src", "deep"), { recursive: true });
    mkdirSync(join(root, "src", "node_modules", "x"), { recursive: true });
    writeFileSync(join(root, "src", "b.js"), "b");
    writeFileSync(join(root, "src", "deep", "a.js"), "a");
    writeFileSync(join(root, "src", "notes.txt"), "no");
    writeFileSync(join(root, "src", "node_modules", "x", "c.js"), "no");
    assert.deepEqual(readSources(root, ["src"], [".js"]), [
      { path: "src/b.js", text: "b" },
      { path: "src/deep/a.js", text: "a" },
    ]);
  });
});

describe("rankFindings", () => {
  const hit = { path: "a.js", line: 1, text: "x" };
  const finding = (phrase, contested, prototypeUses, hits = [hit]) => ({
    term: "T",
    phrase,
    contested,
    prototypeUses,
    hits,
  });
  const ranked = rankFindings([
    finding("contested", true, 5, [hit, hit]),
    finding("shared", false, 3),
    finding("introduced-few", false, 0),
    finding("introduced-many", false, 0, [hit, hit, hit]),
  ]);

  test("puts what the prototype never uses first, then shared, then contested", () => {
    assert.deepEqual(
      ranked.map(({ phrase, signal }) => [phrase, signal]),
      [
        ["introduced-many", "introduced"],
        ["introduced-few", "introduced"],
        ["shared", "shared"],
        ["contested", "contested"],
      ],
    );
  });

  test("a contested finding keeps its count but not its hits", () => {
    const contested = ranked.find(({ signal }) => signal === "contested");
    assert.equal(contested.hitCount, 2);
    assert.deepEqual(contested.hits, []);
    assert.equal(ranked[0].hits.length, 3);
  });
});
