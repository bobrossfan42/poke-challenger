/**
 * Injectable randomness for the battle engine (spec §4.3).
 *
 * Seeded mulberry32 PRNG: deterministic for a given seed, so automated
 * tests and simulations are fully reproducible. The engine never calls
 * Math.random directly — every random decision flows through an rng
 * instance created here.
 */

/**
 * Create a seeded RNG.
 * @param {number} seed - integer seed (any 32-bit value)
 */
export function createRng(seed = 1) {
  let state = seed >>> 0;

  function next() {
    // mulberry32
    state = (state + 0x6d2b79f5) >>> 0;
    let t = state;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  }

  return {
    /** @returns {number} float in [0, 1) */
    next,

    /** @returns {number} integer in [0, max) */
    int(max) {
      return Math.floor(next() * max);
    },

    /** @returns {number} integer in [min, max] inclusive */
    range(min, max) {
      return min + Math.floor(next() * (max - min + 1));
    },

    /**
     * Chance roll, e.g. chance(1, 4) is 1-in-4.
     * @returns {boolean}
     */
    chance(numerator, denominator = 100) {
      return this.int(denominator) < numerator;
    },

    /** Fisher–Yates shuffle (returns a new array). */
    shuffle(array) {
      const copy = [...array];
      for (let i = copy.length - 1; i > 0; i--) {
        const j = this.int(i + 1);
        [copy[i], copy[j]] = [copy[j], copy[i]];
      }
      return copy;
    },

    /** Current internal state (for debugging/repro). */
    get state() {
      return state;
    },
  };
}

/** Create an RNG seeded from the clock (production use only — tests must seed). */
export function createUnseededRng() {
  return createRng(Date.now() % 4294967296);
}