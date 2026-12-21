// Looks up names a person typed. A plain record also answers to the names
// every object inherits, such as "constructor", which nobody defined.

/**
 * @example
 * ownValue({ skip: 1 }, "toString"); // undefined
 *
 * @template Value
 * @param {Record<string, Value>} record
 * @param {string} name
 * @returns {Value | undefined} Only what the record itself holds.
 */
export function ownValue(record, name) {
  return Object.hasOwn(record, name) ? record[name] : undefined;
}
