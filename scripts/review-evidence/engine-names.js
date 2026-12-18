// The names the engine's code gives: what the package exports, what is
// declared anywhere in the source, and every identifier written (comments
// included).

const BRACED_EXPORT = /export\s*\{([^}]*)\}/g;
const DECLARED_EXPORT =
  /export\s+(?:const|let|var|function\*?|class)\s+([\w$]+)/g;
const FUNCTION_OR_CLASS = /\b(?:function\*?|class)\s+([A-Za-z_$][\w$]*)/g;
const CONSTANT = /\b(?:const|let|var)\s+([A-Za-z_$][\w$]*)\s*=/g;
const COMMENT_STARTS = ["//", "/*", "*"];
const IDENTIFIER = /[A-Za-z_$][\w$]*/g;

/**
 * @param {string} line
 * @returns {boolean} True for a line that is only a comment.
 */
function isCommentLine(line) {
  const start = line.trim();
  return COMMENT_STARTS.some((marker) => start.startsWith(marker));
}

/**
 * @param {string} source
 * @returns {string} The code with whole-line comments and trailing // notes removed.
 */
function withoutComments(source) {
  return source
    .split("\n")
    .filter((line) => !isCommentLine(line))
    .map((line) => line.split("//")[0])
    .join("\n");
}

/**
 * @param {string} list The inside of export { ... }.
 * @returns {string[]} The exported names, using the alias after "as".
 */
function namesInBraces(list) {
  return list
    .split(",")
    .map((item) => item.trim().split(" as ").at(-1).trim())
    .filter(Boolean);
}

/**
 * @example
 * parseIndexExports('export { a, b as c } from "./x.js";'); // ["a", "c"]
 *
 * @param {string} indexSource The text of the engine's index.js.
 * @returns {string[]} The public API, in the order written.
 */
export function parseIndexExports(indexSource) {
  const code = withoutComments(indexSource);
  const braced = [...code.matchAll(BRACED_EXPORT)].flatMap(([, list]) =>
    namesInBraces(list),
  );
  const direct = [...code.matchAll(DECLARED_EXPORT)].map(([, name]) => name);
  return [...braced, ...direct];
}

/**
 * @example
 * [...findDeclarations("export function f() {}")]; // ["f"]
 *
 * @param {string} source
 * @returns {Set<string>} Names declared as a function, class or constant,
 *   anywhere in the file, including inside functions.
 */
export function findDeclarations(source) {
  const code = withoutComments(source);
  const names = [FUNCTION_OR_CLASS, CONSTANT].flatMap((pattern) =>
    [...code.matchAll(pattern)].map(([, name]) => name),
  );
  return new Set(names);
}

/**
 * @param {string} source
 * @returns {Set<string>} Every identifier-shaped word, comments included.
 */
export function identifiersIn(source) {
  return new Set(source.match(IDENTIFIER) ?? []);
}
