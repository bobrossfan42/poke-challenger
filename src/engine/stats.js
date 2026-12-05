/**
 * Generation III stat calculations (spec §4.2).
 *
 * Formulas (FireRed/LeafGreen):
 *   HP:  floor((2*B + IV + floor(EV/4)) * L / 100) + L + 10
 *   Other: (floor((2*B + IV + floor(EV/4)) * L / 100) + 5) * nature
 *
 * Pokemon Battle Lab teams are preconfigured (spec §2.2): players never
 * set IVs/EVs. Defaults here are IV 31 / EV 0 / neutral nature; the
 * parameters exist so curated gym datasets can specify them per Pokémon.
 */

const STAT_KEYS = ['hp', 'attack', 'defense', 'specialAttack', 'specialDefense', 'speed'];

/** Nature multipliers by stat key. */
export function natureModifier(nature, statKey) {
  if (!nature) return 1;
  if (nature.boost === statKey) return 1.1;
  if (nature.decrease === statKey) return 0.9;
  return 1;
}

/**
 * Calculate one stat.
 * @param {object} opts
 * @param {number} opts.base - base stat
 * @param {number} opts.level
 * @param {number} [opts.iv=31]
 * @param {number} [opts.ev=0]
 * @param {boolean} [opts.isHp]
 * @param {string} [opts.statKey] - stat key for nature lookup
 * @param {{boost?: string, decrease?: string}|null} [opts.nature]
 */
export function calculateStat({ base, level, iv = 31, ev = 0, isHp = false, statKey, nature = null }) {
  const inner = Math.floor((2 * base + iv + Math.floor(ev / 4)) * level / 100);
  if (isHp) {
    return inner + level + 10;
  }
  const mod = nature && statKey ? natureModifier(nature, statKey) : 1;
  return Math.floor((inner + 5) * mod);
}

/**
 * Calculate all six stats from a base-stat record.
 * @param {object} baseStats - { hp, attack, defense, specialAttack, specialDefense, speed }
 * @param {number} level
 * @param {object} [opts] - { iv, ev, nature, natureMap }
 *   natureMap: optional per-stat nature assignment, e.g.
 *   { attack: {boost:'attack',decrease:'specialAttack'}, ... }
 * @returns {{ hp: number, attack: number, defense: number, specialAttack: number, specialDefense: number, speed: number }}
 */
export function calculateStats(baseStats, level, opts = {}) {
  const { iv = 31, ev = 0, nature = null } = opts;

  const result = {};
  for (const key of STAT_KEYS) {
    result[key] = calculateStat({
      base: baseStats[key],
      level,
      iv,
      ev,
      isHp: key === 'hp',
      statKey: key,
      nature,
    });
  }
  return result;
}

/** Convenience: total base stats (BST) of a species record. */
export function baseStatTotal(baseStats) {
  return STAT_KEYS.reduce((sum, k) => sum + baseStats[k], 0);
}