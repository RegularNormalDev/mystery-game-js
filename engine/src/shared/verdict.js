// How the engine says that an input cannot be used: a value with a reason,
// never a silent fix.

/** @typedef {{ status: "Invalid", reason: string }} Invalid */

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
