/**
 * Status conditions, volatiles, and end-of-turn processing (Gen III).
 *
 * Values validated against the Pokémon Showdown Gen 3 mod + base data:
 * - Poison residual:  1/8 max HP   (base conditions, no Gen 3 override)
 * - Burn residual:    1/16 max HP  (base conditions; + physical halving
 *                                     handled in damage.js)
 * - Paralysis:        Speed ×1/2 (floored); 25% move-skip ("fully paralyzed")
 * - Sleep:            1–4 turns    (Gen 3 mod overrides modern 1–3:
 *                                   counter = random(2,6), decremented
 *                                   before each move)
 * - Freeze:           20% thaw check per move attempt; fire-type damaging
 *                       moves thaw instantly; frozen Pokémon cannot move
 * - Confusion:        duration random(2,6) ticks; 33% chance to hurt itself
 *                       with typeless 40-power physical damage (self Atk/Def)
 *
 * Type immunities to statuses (Gen III):
 * - Electric cannot be paralyzed; Fire cannot be burned;
 * - Poison/Steel cannot be poisoned; Ice cannot be frozen.
 */

import { effectiveStat } from './statStages.js';

export const STATUS_KEYS = ['psn', 'brn', 'par', 'slp', 'frz'];

const STATUS_IMMUNITY = {
  psn: (types) => types.includes('poison') || types.includes('steel'),
  brn: (types) => types.includes('fire'),
  par: (types) => types.includes('electric'),
  frz: (types) => types.includes('ice'),
  slp: () => false,
};

/**
 * Attempt to give a combatant a status condition.
 * @param {object} combatant
 * @param {'psn'|'brn'|'par'|'slp'|'frz'} status
 * @param {import('./rng.js').Rng} rng
 * @returns {{ applied: boolean, reason?: string }}
 */
export function applyStatus(combatant, status, rng) {
  if (combatant.fainted || combatant.hp <= 0) return { applied: false, reason: 'fainted' };
  if (combatant.status) return { applied: false, reason: 'already-statused' };
  if (STATUS_IMMUNITY[status]?.(combatant.types)) {
    return { applied: false, reason: 'type-immune' };
  }
  combatant.status = status;
  if (status === 'slp') {
    // Gen III: 1–4 turns (PS gen3 mod: random(2,6) counter, decremented
    // before each move attempt).
    combatant.sleepTurns = rng.range(2, 5);
  }
  return { applied: true };
}

/**
 * Pre-move status gate. Returns:
 *   { canMove: true } | { canMove: false, reason }
 * Handles: sleep countdown, paralysis skip, freeze thaw/lock.
 *
 * @param {object} combatant
 * @param {import('./rng.js').Rng} rng
 * @param {object} move - the move about to be used (for freeze thaw checks)
 */
export function checkStatusGate(combatant, rng, move) {
  if (!combatant.status) return { canMove: true };

  switch (combatant.status) {
    case 'slp': {
      combatant.sleepTurns -= 1;
      if (combatant.sleepTurns <= 0) {
        combatant.status = null;
        combatant.sleepTurns = 0;
        return { canMove: true, wokeUp: true };
      }
      return { canMove: false, reason: 'asleep' };
    }
    case 'par': {
      if (rng.chance(1, 4)) {
        return { canMove: false, reason: 'paralyzed' };
      }
      return { canMove: true };
    }
    case 'frz': {
      // Fire-type damaging moves thaw instantly (Gen III behavior).
      if (move && move.type === 'Fire' && typeof move.basePower === 'number') {
        combatant.status = null;
        return { canMove: true, thawed: true };
      }
      if (rng.chance(1, 5)) {
        combatant.status = null;
        return { canMove: true, thawed: true };
      }
      return { canMove: false, reason: 'frozen' };
    }
    default:
      return { canMove: true };
  }
}

/**
 * Confusion gate: 33% chance to hurt itself while confused.
 * Confusion damage: typeless, 40 power, physical vs own stats, cannot crit.
 *
 * @param {object} combatant
 * @param {import('./rng.js').Rng} rng
 * @param {(args: object) => { damage: number }} calculateDamageFn
 * @returns {{ confused: boolean, selfDamage?: number }}
 */
export function checkConfusion(combatant, rng, calculateDamageFn) {
  if (!combatant.confusionTurns || combatant.confusionTurns <= 0) {
    return { confused: false };
  }
  combatant.confusionTurns -= 1;
  if (!rng.chance(33, 100)) {
    return { confused: true };
  }
  // critRate 0 guarantees no critical hit (see rollCritical).
  const { damage } = calculateDamageFn({
    attacker: combatant,
    defender: combatant,
    move: { type: '???', basePower: 40, category: 'Physical', critRate: 0 },
    rng,
  });
  return { confused: true, selfDamage: damage };
}

/**
 * End-of-turn residual damage: poison 1/8, burn 1/16 (both floored,
 * minimum 1 if the combatant survives at least positive damage).
 * @returns {{ psn?: number, brn?: number }}
 */
export function residualDamage(combatant) {
  const out = {};
  if (combatant.status === 'psn') {
    out.psn = Math.max(1, Math.floor(combatant.maxHp / 8));
  } else if (combatant.status === 'brn') {
    out.brn = Math.max(1, Math.floor(combatant.maxHp / 16));
  }
  return out;
}

/**
 * Speed used for turn order (Gen III): stat stages apply (Bubble's Speed
 * drop must actually reorder turns), then paralysis halves (floored).
 */
export function effectiveSpeed(combatant) {
  const spe = effectiveStat(combatant, 'speed');
  if (combatant.status === 'par') {
    return Math.floor((spe * 50) / 100);
  }
  return spe;
}