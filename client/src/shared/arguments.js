// Turns command line words into a command and its options. Only the input
// format is checked here; sizes are checked by the engine.
import { text } from "./texts.js";

/**
 * @typedef {object} CommandOptions
 * @property {number | number[]} global Size of the Global Item Set (a list for scale).
 * @property {number | number[]} final-answer-set Size of the Final Answer Set.
 * @property {number | number[]} players Number of players.
 * @property {string} answer Client answer name, for scenario and scale.
 * @property {string} flow Which flow to run.
 * @property {number | number[]} player-set Size of each Player Set.
 * @property {number | number[]} guess Size of the guess.
 * @property {string} response Client response name, for the guessing flow.
 * @property {number | undefined} seed Makes the run repeatable.
 * @property {boolean} debug Writes JSON debug lines to stderr.
 * @property {boolean} keys Reads raw keys from stdin, as the browser terminal sends them.
 * @property {boolean} raw For partition: hand the subsets to the engine without createSubset.
 * @property {string} subsets For partition: subsets written kind[@owner]:items and joined by "/", or none.
 * @property {string} find For partition: kind[@owner] of the subset to look up.
 * @property {number[] | undefined} correct The Final Answer Set, for judge.
 * @property {number[] | undefined} finalAnswer Final answer, for judge.
 * @property {number[] | undefined} held Player Set of player 1, for respond.
 * @property {number[] | undefined} others Player Set of player 2, for respond.
 * @property {number[] | undefined} guessed Guess, for respond.
 * @property {number[] | undefined} items For partition: the Global Item Set as written, instead of one built from --global.
 * @property {number} responder For respond: the position of the player who answers the guess.
 * @property {number | undefined} show For respond: the item of the Show response to check.
 * @property {boolean} skip For respond: check the Skip response.
 */
/** @typedef {{ command: string, options: CommandOptions }} CommandLine */

const DEFAULT_SIZES = {
  global: 10,
  "final-answer-set": 3,
  players: 4,
  "player-set": 2,
  guess: 3,
};
const SIZE_OPTIONS = Object.keys(DEFAULT_SIZES);
const DEFAULT_NAMES = {
  flow: "final-answer",
  answer: "correct",
  response: "valid",
  subsets: "",
  find: "",
};
const TEXT_OPTIONS = Object.keys(DEFAULT_NAMES);
const FLAG_OPTIONS = ["debug", "keys", "raw", "skip"];
// Item lists for judge: option name to its key in CommandOptions.
const ITEM_LIST_OPTIONS = {
  correct: "correct",
  "final-answer": "finalAnswer",
  held: "held",
  others: "others",
  guessed: "guessed",
  items: "items",
};
// Numbers that are never lists, not even for scale.
const SINGLE_NUMBERS = { responder: 1, show: undefined };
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
 * splitLine("scale --seed 3"); // ["scale", "--seed", "3"]
 *
 * @param {string} line
 * @returns {string[]}
 */
export function splitLine(line) {
  return line.trim().split(/\s+/).filter(Boolean);
}

/**
 * @param {string[]} words Pairs of "--name value", plus the flags "--debug" and "--keys".
 * @param {boolean} sizesAreLists
 * @returns {CommandOptions}
 */
function readOptions(words, sizesAreLists) {
  const options = defaultOptions(sizesAreLists);
  for (let index = 0; index < words.length; index += 1) {
    const name = optionName(words[index]);
    if (FLAG_OPTIONS.includes(name)) {
      options[name] = true;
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
 * @example
 * defaultOptions(false).players; // 4
 *
 * @param {boolean} sizesAreLists True for scale, where each size is a list.
 * @returns {CommandOptions}
 */
export function defaultOptions(sizesAreLists) {
  const sizes = Object.fromEntries(
    SIZE_OPTIONS.map((name) => {
      const size = DEFAULT_SIZES[name];
      return [name, sizesAreLists ? [size] : size];
    }),
  );
  return {
    ...sizes,
    ...DEFAULT_NAMES,
    ...SINGLE_NUMBERS,
    seed: undefined,
    ...Object.fromEntries(FLAG_OPTIONS.map((name) => [name, false])),
    ...Object.fromEntries(
      Object.values(ITEM_LIST_OPTIONS).map((name) => [name, undefined]),
    ),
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
    ...TEXT_OPTIONS,
    ...Object.keys(ITEM_LIST_OPTIONS),
    ...Object.keys(SINGLE_NUMBERS),
    "seed",
    ...FLAG_OPTIONS,
  ];
  if (!word.startsWith("--") || !known.includes(name)) {
    throw new Error(text("errors.unknownOption", { word }));
  }
  return name;
}

/**
 * @param {string} name
 * @param {boolean} sizesAreLists
 * @returns {boolean} True for item lists, and for sizes when they are lists, as in scale.
 */
function isListOption(name, sizesAreLists) {
  const isSize = sizesAreLists && name !== "seed" && !(name in SINGLE_NUMBERS);
  return name in ITEM_LIST_OPTIONS || isSize;
}

/**
 * @param {string} name
 * @param {string | undefined} value
 * @param {boolean} sizesAreLists
 * @returns {string | number | number[]}
 */
function readValue(name, value, sizesAreLists) {
  if (TEXT_OPTIONS.includes(name)) {
    return value ?? "";
  }
  return isListOption(name, sizesAreLists)
    ? wholeNumbers(name, value)
    : wholeNumber(name, value);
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
    throw new Error(text("errors.expectedWholeNumber", { name, value }));
  }
  return Number(value);
}
