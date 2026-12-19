// Fake random sources for the config tests.

// With the lowest values, every draw is the first items still available.
export class LowestRandomSource {
  randomInteger = (low) => low;
}

// Seeded (Park-Miller): two instances give the same picks.
export class SeededRandomSource {
  #state = 7;

  randomInteger = (low, high) => {
    this.#state = (this.#state * 48271) % 2147483647;
    return low + (this.#state % (high - low + 1));
  };
}

// Returns the listed values in order; "low" and "high" mean that end.
export class ScriptedRandomSource {
  #script;

  /** @param {(number | "low" | "high")[]} script */
  constructor(script) {
    this.#script = [...script];
  }

  randomInteger = (low, high) => {
    const next = this.#script.shift() ?? "low";
    if (next === "low") {
      return low;
    }
    return next === "high" ? high : next;
  };
}
