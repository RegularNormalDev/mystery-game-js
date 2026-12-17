// Turns command line words into a command and its options. Only the input
// format is checked here; sizes are checked by the engine.

/**
 * @typedef {object} CommandOptions
 * @property {number | number[]} global Size of the global set (a list for scale).
 * @property {number | number[]} subset Size of the correct collection.
 * @property {number | number[]} players Number of players.
 * @property {string} answer Client answer name, for scenario and scale.
 * @property {number | undefined} seed Makes the run repeatable.
 * @property {boolean} debug Writes JSON debug lines to stderr.
 * @property {number[] | undefined} correct Correct collection, for judge.
 * @property {number[] | undefined} finalAnswer Final answer, for judge.
 */
/** @typedef {{ command: string, options: CommandOptions }} CommandLine */

const SIZE_OPTIONS = ["global", "subset", "players"];
const DEFAULT_SIZES = { global: 10, subset: 3, players: 4 };
// Item lists for judge: option name to its key in CommandOptions.
const ITEM_LIST_OPTIONS = { correct: "correct", "final-answer": "finalAnswer" };
const EMPTY_LIST = "[]";

/**
 * @example
 * parseCommandLine(["scenario", "--global", "5"]).options.global; // 5
 *
 * @param {string[]} words The arguments after the program name.
 * @returns {CommandLine} "shell" when no command is given.
 * @throws {Error} For an unknown option or a value that is not a whole number.
 */
export function parseCommandLine(words) {
  const [first, ...rest] = words;
  const hasCommand = first !== undefined && !first.startsWith("--");
  const command = hasCommand ? first : "shell";
  const optionWords = hasCommand ? rest : words;
  return { command, options: readOptions(optionWords, command === "scale") };
}

/**
 * Splits a line typed in the shell into words.
 *
 * @example
 * splitLine("play --seed 3"); // ["play", "--seed", "3"]
 *
 * @param {string} line
 * @returns {string[]}
 */
export function splitLine(line) {
  return line.trim().split(/\s+/).filter(Boolean);
}

/**
 * @param {string[]} words Pairs of "--name value", plus the "--debug" flag.
 * @param {boolean} sizesAreLists
 * @returns {CommandOptions}
 */
function readOptions(words, sizesAreLists) {
  const options = defaultOptions(sizesAreLists);
  for (let index = 0; index < words.length; index += 1) {
    const name = optionName(words[index]);
    if (name === "debug") {
      options.debug = true;
      continue;
    }
    index += 1;
    options[ITEM_LIST_OPTIONS[name] ?? name] = readValue(
      name,
      words[index],
      sizesAreLists,
    );
  }
  return options;
}

/**
 * @param {boolean} sizesAreLists
 * @returns {CommandOptions}
 */
function defaultOptions(sizesAreLists) {
  const sizes = Object.fromEntries(
    SIZE_OPTIONS.map((name) => {
      const size = DEFAULT_SIZES[name];
      return [name, sizesAreLists ? [size] : size];
    }),
  );
  return {
    ...sizes,
    answer: "correct",
    seed: undefined,
    debug: false,
    correct: undefined,
    finalAnswer: undefined,
  };
}

/**
 * @param {string} word
 * @returns {string}
 * @throws {Error} When the word is not a known option.
 */
function optionName(word) {
  const name = word.replace(/^--/, "");
  const known = [
    ...SIZE_OPTIONS,
    ...Object.keys(ITEM_LIST_OPTIONS),
    "answer",
    "seed",
    "debug",
  ];
  if (!word.startsWith("--") || !known.includes(name)) {
    throw new Error(`unknown option "${word}"`);
  }
  return name;
}

/**
 * @param {string} name
 * @param {string | undefined} value
 * @param {boolean} sizesAreLists
 * @returns {string | number | number[]}
 */
function readValue(name, value, sizesAreLists) {
  if (name === "answer") {
    return value ?? "";
  }
  const isList =
    name in ITEM_LIST_OPTIONS || (sizesAreLists && name !== "seed");
  return isList ? wholeNumbers(name, value) : wholeNumber(name, value);
}

/**
 * @param {string} name
 * @param {string | undefined} value Comma separated, such as "1,3,9", or "[]".
 * @returns {number[]}
 */
function wholeNumbers(name, value) {
  if (value === EMPTY_LIST) {
    return [];
  }
  return (value ?? "").split(",").map((part) => wholeNumber(name, part));
}

/**
 * @param {string} name
 * @param {string | undefined} value
 * @returns {number}
 * @throws {Error} When the value is not a whole number.
 */
function wholeNumber(name, value) {
  if (!/^-?\d+$/.test(value ?? "")) {
    throw new Error(`expected a whole number for --${name}, got "${value}"`);
  }
  return Number(value);
}
