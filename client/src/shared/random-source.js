// The engine takes randomness as randomInteger(low, high); this file builds one.

/** @typedef {(low: number, high: number) => number} RandomInteger Inclusive. */

const PARK_MILLER_MODULUS = 2147483647;
const PARK_MILLER_MULTIPLIER = 48271;

/**
 * A random source for the engine. A seed makes runs repeatable, which the
 * end-to-end tests rely on; without one, Math.random is used.
 *
 * @example
 * const randomInteger = createRandomSource(42);
 * randomInteger(1, 6); // the same number on every run with seed 42
 *
 * @param {number | undefined} seed A whole number, or none.
 * @returns {RandomInteger}
 */
export function createRandomSource(seed) {
  if (seed === undefined) {
    return (low, high) => low + Math.floor(Math.random() * (high - low + 1));
  }
  return createSeededSource(seed);
}

/**
 * Park-Miller generator: small, dependency-free and good enough for a game.
 *
 * @param {number} seed
 * @returns {RandomInteger}
 */
function createSeededSource(seed) {
  // The generator needs a positive state: % alone keeps the sign of the seed.
  const remainder = seed % PARK_MILLER_MODULUS;
  let state = (remainder + PARK_MILLER_MODULUS) % PARK_MILLER_MODULUS || 1;
  return (low, high) => {
    state = (state * PARK_MILLER_MULTIPLIER) % PARK_MILLER_MODULUS;
    return low + (state % (high - low + 1));
  };
}
