/**
 * Generation III damage calculation (spec §4.2).
 *
 * Core formula (FireRed/LeafGreen):
 *   base = ((2*L/5 + 2) * Power * A / D) / 50 + 2      (integer-floored)
 *
 * Modifier order (Gen III):
 *   1. Burn halving on physical attacks (unless Guts — not in catalog)
 *   2. Ability modifiers (adaptability-style STAB handled in catalog layer)
 *   3. Type effectiveness (0 → no damage; immunities incl. Levitate)
 *   4. STAB (×1.5; ×2 with Adaptability)
 *   5. Critical hit (×2 in Gen III; uses attacker's positive offensive
 *      stages, ignores defender's defensive stages)
 *   6. Random factor: ×(85..100)/100
 *
 * Critical hit rates (Gen II–V stage system, per Serebii/Bulbapedia):
 *   standard moves: 6.25% (1/16); high-crit moves: 12.5% (1/8).
 *
 * Fixed-damage moves (Seismic Toss = level, Dragon Rage = 40) are marked
 * `fixedDamage` in the move data; the caller supplies the damage directly.
 */

import { typeEffectiveness, categoryForType, hasType } from './typeChart.js';
import { effectiveStat } from './statStages.js';

export const CRIT_RATE_STANDARD = 1 / 16; // 6.25%
export const CRIT_RATE_HIGH = 1 / 8;      // 12.5% (high-crit moves)

/**
 * Decide whether a move scores a critical hit.
 * @param {object} move - catalog move (critRate optional override)
 * @param {import('./rng.js').Rng} rng
 */
export function rollCritical(move, rng) {
  const rate = move.critRate ?? CRIT_RATE_STANDARD;
  if (!(rate > 0)) return false; // explicit 0 disables crits (e.g. confusion)
  return rng.chance(1, Math.round(1 / rate));
}

/**
 * Calculate damage for a damaging move.
 *
 * @param {object} params
 * @param {object} params.attacker - combatant (stats, statStages, status, types, ability)
 * @param {object} params.defender - combatant
 * @param {object} params.move - { type, basePower, category?, critRate?, fixedDamage?, ignoresAbilityImmunity? }
 * @param {import('./rng.js').Rng} params.rng
 * @param {number} [params.level] - defaults to attacker.level
 * @param {{ damage?: number }} [params.forced] - fixed-damage override (e.g. Seismic Toss)
 * @returns {{ damage: number, effectiveness: number, crit: boolean, typeless: boolean }}
 */
export function calculateDamage({ attacker, defender, move, rng, level, forced }) {
  const lv = level ?? attacker.level;
  // Typeless moves (Struggle, confusion damage) ignore type entirely:
  // no effectiveness, no STAB, always Physical (Gen III).
  const type = move.typeless ? '???' : (move.type ?? '???');
  const typeless = type === '???';

  // --- Type effectiveness (and Levitate-style immunities) ---
  let eff = 1;
  if (!typeless) {
    let immune = false;
    for (const t of defender.types) {
      if (typeEffectiveness(type, [t]) === 0) immune = true;
    }
    // Ability immunity: Levitate (Ground). Future abilities plug in here.
    if (!immune && !move.ignoresImmunity && defender.ability === 'levitate' && type === 'Ground') {
      immune = true;
    }
    if (immune) {
      return { damage: 0, effectiveness: 0, crit: false, typeless };
    }
    eff = typeEffectiveness(type, defender.types);
  }

  // --- Fixed-damage moves ---
  if (forced && typeof forced.damage === 'number') {
    let dmg = Math.max(1, Math.floor(forced.damage));
    if (!typeless) dmg = Math.max(1, Math.floor(dmg * eff));
    const randFactor = rng.range(85, 100) / 100;
    dmg = Math.max(1, Math.floor(dmg * randFactor));
    return { damage: dmg, effectiveness: eff, crit: false, typeless };
  }

  const power = move.basePower;
  if (typeof power !== 'number' || power <= 0) {
    throw new Error(`calculateDamage: move "${move.slug ?? '?'}" has no usable base power`);
  }

  // Typeless moves (Struggle, confusion damage) are always Physical.
  const category = move.typeless ? 'Physical' : (move.category ?? categoryForType(type));
  const isPhysical = category === 'Physical';

  // --- Stat stages: crit uses attacker's positive offensive stages and
  // ignores defender's defensive stages (Gen III rule) ---
  const crit = rollCritical(move, rng);
  const atkKey = isPhysical ? 'attack' : 'specialAttack';
  const defKey = isPhysical ? 'defense' : 'specialDefense';

  let atkStat = effectiveStat(attacker, atkKey);
  let defStat = effectiveStat(defender, defKey);
  if (crit) {
    atkStat = Math.floor(attacker.stats[atkKey] * stageMultFor(attacker.statStages[atkKey] ?? 0, false));
    defStat = defender.stats[defKey]; // defender stages ignored
  }

  // --- Base damage ---
  let damage = Math.floor(
    Math.floor(
      Math.floor((2 * lv) / 5 + 2) * power * (atkStat / defStat)
    ) / 50
  ) + 2;

  // --- 1. Burn halving (physical) ---
  if (isPhysical && attacker.status === 'brn') {
    damage = Math.floor(damage / 2);
  }

  // --- 2/4. STAB (with optional adaptability-style doubling) ---
  const stabMultiplier = hasType(attacker.types, type) ? (move.stabMultiplier ?? 1.5) : 1;
  damage = Math.floor(damage * stabMultiplier);

  // --- 3. Type effectiveness ---
  damage = Math.floor(damage * eff);

  // --- 5. Critical ×2 ---
  if (crit) {
    damage = Math.floor(damage * 2);
  }

  // --- 6. Random factor 85–100% ---
  damage = Math.max(1, Math.floor((damage * rng.range(85, 100)) / 100));

  return { damage, effectiveness: eff, crit, typeless };
}

// Local helper: positive-only stage multiplier for crit attack stat.
function stageMultFor(stage, allowNegative = true) {
  const s = allowNegative ? stage : Math.max(0, Math.min(6, stage));
  if (s >= 0) return (2 + s) / 2;
  return 2 / (2 - s);
}

/**
 * Recoil for effects like Double-Edge / Struggle (fraction of damage dealt).
 * @returns {number} recoil HP
 */
export function recoilDamage(damageDealt, fraction) {
  return Math.max(1, Math.floor(damageDealt * fraction));
}

/**
 * HP drained by draining moves (Mega Drain lineage): half of damage dealt
 * in Gen III (recovery was 50% through Gen IV).
 */
export function drainedHeal(damageDealt) {
  return Math.max(1, Math.floor(damageDealt / 2));
}