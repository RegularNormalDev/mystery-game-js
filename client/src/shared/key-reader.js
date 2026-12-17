// Turns the bytes of a keyboard into key names. The same parser serves a real
// terminal in raw mode and a pipe, where the browser terminal sends raw keys.

/**
 * A key is one of these names, or the single printable character itself.
 *
 * @typedef {"up" | "down" | "left" | "right" | "enter" | "backspace" | "escape" | "interrupt" | string} Key
 */

const ESCAPE = "\u001b";
const SEQUENCES = {
  "\u001b[A": "up",
  "\u001b[B": "down",
  "\u001b[C": "right",
  "\u001b[D": "left",
  "\u001bOA": "up",
  "\u001bOB": "down",
  "\u001bOC": "right",
  "\u001bOD": "left",
  "\r": "enter",
  "\n": "enter",
  "\u007f": "backspace",
  "\b": "backspace",
  "\u0003": "interrupt",
};
const SEQUENCE_STARTS = Object.keys(SEQUENCES);
// Other escape sequences (Delete, Home, Ctrl+arrows, ...) are read and ignored.
// The Escape byte is spliced in, so the patterns hold no control character.
const OTHER_SEQUENCE = new RegExp(`^${ESCAPE}(\\[[0-9;?]*[A-Za-z~]|O[A-Za-z])`);
const UNFINISHED_SEQUENCE = new RegExp(`^${ESCAPE}(\\[[0-9;?]*|O)?$`);

/**
 * @typedef {object} KeyParser
 * @property {(text: string) => Key[]} feed Keys completed by this text.
 * @property {() => Key[]} flush Gives up on a waiting sequence: a lone Escape is the escape key.
 * @property {() => boolean} isWaiting True while a sequence may still continue.
 */

/**
 * @example
 * const parser = createKeyParser();
 * parser.feed("\u001b[B7"); // ["down", "7"]
 *
 * @returns {KeyParser}
 */
export function createKeyParser() {
  let pending = "";
  return {
    feed(text) {
      const { keys, rest } = readKeys(pending + text);
      pending = rest;
      return keys;
    },
    flush() {
      const keys = pending === ESCAPE ? ["escape"] : [];
      pending = "";
      return keys;
    },
    isWaiting: () => pending !== "",
  };
}

/**
 * @param {string} text
 * @returns {{ keys: Key[], rest: string }} What is left is an unfinished sequence.
 */
function readKeys(text) {
  const keys = [];
  let rest = text;
  while (rest !== "") {
    const step = readOne(rest);
    if (step === null) {
      break;
    }
    if (step.key !== null) {
      keys.push(step.key);
    }
    rest = rest.slice(step.length);
  }
  return { keys, rest };
}

/**
 * @param {string} text Not empty.
 * @returns {{ key: Key | null, length: number } | null} Null when more bytes are needed.
 */
function readOne(text) {
  const known = SEQUENCE_STARTS.find((sequence) => text.startsWith(sequence));
  if (known !== undefined) {
    return { key: SEQUENCES[known], length: known.length };
  }
  if (text.startsWith(ESCAPE)) {
    return readUnknownEscape(text);
  }
  const [character] = text;
  return {
    key: isPrintable(character) ? character : null,
    length: character.length,
  };
}

/**
 * @param {string} text Starts with Escape and is no known key.
 * @returns {{ key: Key | null, length: number } | null} Null when more bytes are needed.
 */
function readUnknownEscape(text) {
  const other = OTHER_SEQUENCE.exec(text);
  if (other) {
    return { key: null, length: other[0].length };
  }
  return UNFINISHED_SEQUENCE.test(text)
    ? null
    : { key: "escape", length: ESCAPE.length };
}

/**
 * @param {string} character
 * @returns {boolean}
 */
function isPrintable(character) {
  return character >= " " && character !== "\u007f";
}
