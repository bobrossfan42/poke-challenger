/**
 * Curated move catalog (spec §4.2):
 * "Every available move ... must have its correct properties and implemented
 *  effects. Unsupported mechanics must not be silently approximated."
 *
 * RULES:
 * - Numeric properties (type, power, accuracy, PP, priority) are READ from
 *   the validated src/data/gen3/gen3-moves.json dataset at load time — the
 *   catalog never re-states them, so numbers can't drift.
 * - `implemented: true` means every aspect of the move's Gen III behavior is
 *   handled by battle.js. A move absent from this catalog is NOT usable in
 *   challenges (the engine rejects it loudly).
 * - Secondary-effect chances here match the Gen III dataset's `secondary`
 *   summary (Pokémon Showdown Gen 3 layer), e.g. Rock Slide flinch 30%,
 *   Bite flinch 30%, Lick paralysis 30%, Confusion 10%.
 *
 * Deliberately deferred until their mechanics are implemented + validated
 * (Phase 4+): powder-move immunity nuances, fixed-damage moves (Seismic
 * Toss/Dragon Rage), two-turn moves (Dig/Fly/SolarBeam), Trainer-managed
 * stat-lowering fields, Thunder Wave accuracy nuance, entry hazards.
 */

import gen3Moves from '../data/gen3/gen3-moves.json' with { type: 'json' };

const GEN3_BY_SLUG = new Map(gen3Moves.moves.map((m) => [m.slug, m]));

/**
 * Effect descriptors understood by the battle engine. Kinds:
 *   { kind: 'damaging' }                                  — plain damage
 *   { kind: 'damaging', status: 'brn', chance: 10 }       — + status chance
 *   { kind: 'damaging', status: 'par', chance: 30 }
 *   { kind: 'damaging', flinch: 30 }                      — + flinch chance
 *   { kind: 'damaging', boosts: { speed: -1 }, chance: 10, target: 'foe' }
 *   { kind: 'damaging', boosts: { attack: 1 }, chance: 10, target: 'self' }
 *     (target 'self' ⇒ the boost lands on the USER, e.g. Metal Claw)
 *   { kind: 'damaging', drain: 0.5 }                      — heal half dealt
 *   { kind: 'damaging', recoil: 0.25 }                    — attacker recoil
 *   { kind: 'status', status: 'slp' }                     — inflict status
 *   { kind: 'status', status: 'par', typeRestricted?: true }
 *   { kind: 'statChange', target: 'self'|'foe', stat, stages }
 *   { kind: 'confusion', chance: 10 }                     — damaging + confuse
 */
const CATALOG = {
  /* ---------- Normal ---------- */
  tackle: { implemented: true, effect: { kind: 'damaging' } },
  scratch: { implemented: true, effect: { kind: 'damaging' } },
  growl: {
    implemented: true,
    effect: { kind: 'statChange', target: 'foe', stat: 'attack', stages: -1 },
  },
  tailwhip: {
    implemented: true,
    effect: { kind: 'statChange', target: 'foe', stat: 'defense', stages: -1 },
  },
  bodyslam: {
    implemented: true,
    effect: { kind: 'damaging', status: 'par', chance: 30 },
  },
  doubleedge: {
    implemented: true,
    effect: { kind: 'damaging', recoil: 0.25 },
  },
  slash: {
    implemented: true,
    critRate: 1 / 8, // high-crit move (Gen II–V stage system)
    effect: { kind: 'damaging' },
  },

  /* ---------- Fire ---------- */
  ember: {
    implemented: true,
    effect: { kind: 'damaging', status: 'brn', chance: 10 },
  },
  flamethrower: {
    implemented: true,
    effect: { kind: 'damaging', status: 'brn', chance: 10 },
  },
  fireblast: {
    implemented: true,
    effect: { kind: 'damaging', status: 'brn', chance: 10 },
  },

  /* ---------- Water ---------- */
  watergun: { implemented: true, effect: { kind: 'damaging' } },
  surf: { implemented: true, effect: { kind: 'damaging' } },
  bubble: {
    implemented: true,
    // Stat keys match combatant.statStages ('speed', not 'spe') — and
    // effectiveSpeed() applies speed stages for turn order (Gen III).
    effect: { kind: 'damaging', boosts: { speed: -1 }, chance: 10, target: 'foe' },
  },

  /* ---------- Grass ---------- */
  vinewhip: { implemented: true, effect: { kind: 'damaging' } },
  razorleaf: {
    implemented: true,
    critRate: 1 / 8,
    effect: { kind: 'damaging' },
  },
  megadrain: {
    implemented: true,
    effect: { kind: 'damaging', drain: 0.5 },
  },
  gigadrain: {
    implemented: true,
    effect: { kind: 'damaging', drain: 0.5 },
  },
  sleeppowder: {
    implemented: true,
    effect: { kind: 'status', status: 'slp' },
    // Gen III: grass types are NOT immune to powders (immunity arrived Gen VI).
  },
  stunspore: {
    implemented: true,
    effect: { kind: 'status', status: 'par' },
  },

  /* ---------- Electric ---------- */
  thundershock: {
    implemented: true,
    effect: { kind: 'damaging', status: 'par', chance: 10 },
  },
  thunder: {
    implemented: true,
    effect: { kind: 'damaging', status: 'par', chance: 30 },
  },

  /* ---------- Psychic ---------- */
  confusion: {
    implemented: true,
    effect: { kind: 'confusion', chance: 10 },
  },
  psybeam: {
    implemented: true,
    // Gen III: 10% chance to confuse (verified against Serebii Gen III
    // AttackDex, Theriodex, and Pokémon Database; this is the dataset's
    // "complex" secondary).
    effect: { kind: 'confusion', chance: 10 },
  },
  psychic: {
    implemented: true,
    // Gen III: 10% chance to lower the target's Special Defense.
    effect: { kind: 'damaging', boosts: { specialDefense: -1 }, chance: 10, target: 'foe' },
  },

  /* ---------- Rock / Ground ---------- */
  rockthrow: { implemented: true, effect: { kind: 'damaging' } },
  rockslide: {
    implemented: true,
    effect: { kind: 'damaging', flinch: 30 },
  },
  earthquake: { implemented: true, effect: { kind: 'damaging' } },

  /* ---------- Flying ---------- */
  gust: {
    implemented: true,
    effect: { kind: 'damaging' },
    // NOTE: the Gen III "double damage vs semi-invulnerable (Fly/Dig/Bounce)"
    // clause is omitted because no supported move grants such a state; adding
    // Fly/Dig later requires implementing this clause (tracked for Phase 4).
  },
  wingattack: { implemented: true, effect: { kind: 'damaging' } },

  /* ---------- Ghost / Dark ---------- */
  lick: {
    implemented: true,
    effect: { kind: 'damaging', status: 'par', chance: 30 },
  },
  bite: {
    implemented: true,
    effect: { kind: 'damaging', flinch: 30 },
  },
  shadowball: {
    implemented: true,
    // Gen III: Physical (type-based rule); 20% chance to lower the target's
    // Special Defense. damage.js applies specialDefense stages via
    // effectiveStat(), so the drop genuinely reduces incoming special damage.
    effect: { kind: 'damaging', boosts: { specialDefense: -1 }, chance: 20, target: 'foe' },
  },

  /* ---------- Fighting (deferred pending crit-rate re-validation is NOT
     needed: rates are sourced; Karate Chop included) ---------- */
  karatechop: {
    implemented: true,
    critRate: 1 / 8,
    effect: { kind: 'damaging' },
  },

  /* ---------- Steel ---------- */
  metalclaw: {
    implemented: true,
    // Gen III: 10% chance to raise the USER's Attack (verified against the
    // RSE in-game description "A claw attack that may raise the user's
    // ATTACK" + the PS Gen 3 layer). target 'self' ⇒ battle.js applies the
    // boost to the user, not the foe.
    effect: { kind: 'damaging', boosts: { attack: 1 }, chance: 10, target: 'self' },
  },
  irontail: {
    implemented: true,
    // Gen III: 30% chance to lower the target's Defense.
    effect: { kind: 'damaging', boosts: { defense: -1 }, chance: 30, target: 'foe' },
  },

  /* ---------- Poison ---------- */
  sludgebomb: {
    implemented: true,
    // Gen III: Physical (type-based rule); 30% poison chance.
    effect: { kind: 'damaging', status: 'psn', chance: 30 },
  },

  /* ---------- Bug ---------- */
  silverwind: {
    implemented: true,
    // Gen III: 10% chance to raise ALL of the user's stats by one stage
    // (dataset secondary + PS Gen 3 layer). target 'self' ⇒ the boosts land
    // on the user, same pattern as Metal Claw. Stat keys use full names.
    effect: {
      kind: 'damaging',
      boosts: { attack: 1, defense: 1, specialAttack: 1, specialDefense: 1, speed: 1 },
      chance: 10,
      target: 'self',
    },
  },

  /* ---------- Ice ---------- */
  icebeam: {
    implemented: true,
    // Gen III power 95 (modern 90 — see GEN3_VALUE_OVERRIDES in the fetch
    // pipeline); 10% freeze chance.
    effect: { kind: 'damaging', status: 'frz', chance: 10 },
  },

  /* ---------- Dragon ---------- */
  twister: {
    implemented: true,
    effect: { kind: 'damaging', flinch: 20 },
    // NOTE: same semi-invulnerable clause as Gust — the "double power vs
    // Fly/Bounce/Sky Drop" interaction is omitted because no supported move
    // grants such a state (two-turn moves are deferred; see catalog header).
    // 40/100/20 + 20% flinch verified against the Serebii Gen III AttackDex
    // and the theriodex Gen III entry; Dragon = Special in Gen III.
  },

  /* ---------- Always available ---------- */
  struggle: {
    implemented: true,
    typeless: true,
    effect: { kind: 'damaging', recoil: 0.25 },
    // Gen III Struggle: typeless physical, 50 power, 25% recoil, used when
    // all PP are exhausted. Typeless ⇒ no effectiveness/STAB applied.
  },
};

/**
 * Resolve a catalog move: validated Gen III numbers + implemented effect.
 * @param {string} slug - move slug, e.g. 'flamethrower'
 * @returns {object|null} null when the move is not cataloged/implemented.
 */
export function getMove(slug) {
  const entry = CATALOG[slug];
  if (!entry) return null;

  const source = GEN3_BY_SLUG.get(slug);
  if (!source) {
    throw new Error(`Catalog move "${slug}" is missing from the Gen III dataset`);
  }
  if (!source.inGen3) {
    throw new Error(`Catalog move "${slug}" is not a Generation III move`);
  }

  return {
    slug,
    name: source.name ?? slug,
    type: source.type,
    basePower: typeof source.basePower === 'number' ? source.basePower : undefined,
    accuracy: source.accuracy,
    pp: source.pp,
    priority: source.priority ?? 0,
    category: source.category, // derived from type (Gen III)
    fixedDamage: source.fixedDamage ?? false,
    critRate: entry.critRate,
    implemented: true,
    effect: entry.effect,
    typeless: entry.typeless ?? false,
  };
}

/** All catalog slugs (for tests/UI). */
export function catalogSlugs() {
  return Object.keys(CATALOG);
}

/** True when the engine can fully execute this move. */
export function isImplemented(slug) {
  return Boolean(CATALOG[slug]?.implemented);
}