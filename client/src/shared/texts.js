// Every sentence the client shows is in texts.en.json, so the wording and the
// vocabulary can be read and reviewed in one place. Code asks for a text by
// its key, such as text("menu.exit"), and fills the {names} in it.
import { readFileSync } from "node:fs";

/** @typedef {Record<string, unknown>} TextGroup */

const TEXTS = JSON.parse(
  readFileSync(new URL("../texts.en.json", import.meta.url), "utf8"),
);
const PLACEHOLDER = /\{([A-Za-z][\w.]*)\}/g;
const TERM_PREFIX = "vocabulary.";

/**
 * @example
 * text("finalAnswer.winner", { position: 2 }); // "Winner: player 2"
 *
 * @param {string} key Dotted path in texts.en.json.
 * @param {Record<string, unknown>} [values] For the {names} in the text.
 * @returns {string}
 * @throws {Error} When the key is unknown or a value is missing.
 */
export function text(key, values = {}) {
  const raw = rawText(key);
  const sentence = Array.isArray(raw) ? raw.join("\n") : raw;
  return sentence.replace(PLACEHOLDER, (_match, name) =>
    placeholderValue(key, name, values),
  );
}

/**
 * @example
 * rawText("help"); // ["Commands:", "  play-final-answer ...", ...]
 *
 * @param {string} key
 * @returns {string | string[]} The text as written in the file.
 * @throws {Error} When the key is unknown or names a group.
 */
export function rawText(key) {
  const found = key
    .split(".")
    .reduce((group, part) => (isGroup(group) ? group[part] : undefined), TEXTS);
  if (found === undefined) {
    throw new Error(`no text "${key}"`);
  }
  if (isGroup(found)) {
    throw new Error(`"${key}" is a group, not a text`);
  }
  return found;
}

/**
 * @example
 * allTextKeys(); // ["vocabulary.globalItemSet", "menu.exit", ...]
 *
 * @returns {string[]} The key of every text in the file.
 */
export function allTextKeys() {
  return keysOf(TEXTS, "");
}

/**
 * @param {unknown} value
 * @returns {value is TextGroup}
 */
function isGroup(value) {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

/**
 * @param {TextGroup} group
 * @param {string} prefix
 * @returns {string[]}
 */
function keysOf(group, prefix) {
  return Object.entries(group).flatMap(([name, value]) =>
    isGroup(value) ? keysOf(value, `${prefix}${name}.`) : [`${prefix}${name}`],
  );
}

/**
 * @param {string} key The text being filled, for the message.
 * @param {string} name
 * @param {Record<string, unknown>} values
 * @returns {string}
 */
function placeholderValue(key, name, values) {
  if (name.startsWith(TERM_PREFIX)) {
    return text(name);
  }
  if (!Object.hasOwn(values, name)) {
    throw new Error(`text "${key}" needs a value for "${name}"`);
  }
  return String(values[name]);
}
