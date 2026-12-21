// How the engine says that an input cannot be used: a value with a reason,
// never a silent fix.

/** @typedef {{ status: "Invalid", reason: string }} Invalid */

/** @typedef {{ status: "Valid" } | Invalid} Check */
/** @typedef {[(subject: object) => boolean, string]} Rule */

export const VALID = Object.freeze({ status: "Valid" });

/**
 * @example
 * invalid("duplicate item"); // { status: "Invalid", reason: "duplicate item" }
 *
 * @param {string} reason
 * @returns {Invalid}
 */
export function invalid(reason) {
  return { status: "Invalid", reason };
}

/**
 * @example
 * isInvalid(invalid("duplicate item")); // true
 *
 * @param {object} result
 * @returns {boolean}
 */
export function isInvalid(result) {
  return result.status === "Invalid";
}

/**
 * It never fixes what it checks.
 *
 * @example
 * firstBrokenRule({ finalAnswerSetSize: 0 }, rules).reason;
 *
 * @param {object} subject
 * @param {Rule[]} rules A test for "broken", and its reason.
 * @returns {Check} With the first broken rule as the reason.
 */
export function firstBrokenRule(subject, rules) {
  const broken = rules.find(([isBroken]) => isBroken(subject));
  return broken ? invalid(broken[1]) : VALID;
}
