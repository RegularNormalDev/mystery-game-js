// Lint rules for engine/ and client/. The size and nesting limits are the code
// style rules of engine/CLAUDE.md, enforced instead of only written down.
import js from "@eslint/js";
import prettier from "eslint-config-prettier";
import jsdoc from "eslint-plugin-jsdoc";
import sonarjs from "eslint-plugin-sonarjs";
import globals from "globals";

const SOURCE_FILES = ["engine/src/**/*.js", "client/{src,bin,web}/**/*.js"];
const TEST_FILES = ["**/test/**/*.js", "client/playwright.config.js"];

export default [
  {
    ignores: [
      "prototype/",
      "**/node_modules/",
      "client/test-results/",
      "client/playwright-report/",
      "report/",
      "**/results/",
    ],
  },
  js.configs.recommended,
  sonarjs.configs.recommended,
  {
    languageOptions: { ecmaVersion: 2024, globals: globals.node },
    rules: {
      eqeqeq: "error",
      "no-var": "error",
      "prefer-const": "error",
      "no-console": "error",
      "max-lines": [
        "error",
        { max: 500, skipBlankLines: true, skipComments: true },
      ],
    },
  },
  {
    files: SOURCE_FILES,
    plugins: { jsdoc },
    rules: {
      "max-lines-per-function": [
        "error",
        { max: 20, skipBlankLines: true, skipComments: true },
      ],
      "max-depth": ["error", 2],
      complexity: ["error", 6],
      "sonarjs/cognitive-complexity": ["error", 10],
      "jsdoc/require-jsdoc": [
        "error",
        { publicOnly: true, require: { FunctionDeclaration: true } },
      ],
      "jsdoc/require-param": "error",
      "jsdoc/require-returns": ["error", { checkGetters: false }],
      "jsdoc/check-param-names": "error",
      "jsdoc/check-tag-names": "error",
      "jsdoc/no-undefined-types": "error",
    },
  },
  {
    // The web server's only output is its structured JSON log.
    files: ["client/web/server.js"],
    rules: { "no-console": ["error", { allow: ["log"] }] },
  },
  {
    // Test tables and describe blocks are long by nature; sonarjs's test
    // rules assume other frameworks than node:test.
    files: TEST_FILES,
    rules: {
      "sonarjs/no-nested-functions": "off",
      "sonarjs/assertions-in-tests": "off",
    },
  },
  prettier,
];
