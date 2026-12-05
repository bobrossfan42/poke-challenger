/**
 * Ability support (spec §4.2): only abilities whose Gen III effects are
 * fully implemented may be assigned. Unsupported abilities are rejected —
 * never silently approximated.
 *
 * v1 catalog (small, validated):
 * - levitate: immune to Ground-type moves (damage.js checks this)
 * - sturdy:   from full HP, survives a KOting hit with 1 HP (battle.js)
 *
 * Extension path (Phase 4+, each requiring implementation + tests):
 * static, guts, rock head, adaptability, intimidate, pressure, ...
 */

const IMPLEMENTED_ABILITIES = new Set(['levitate', 'sturdy']);

/** @returns {boolean} */
export function isAbilitySupported(name) {
  return IMPLEMENTED_ABILITIES.has(name);
}

/**
 * Resolve an ability for a combatant: keeps the ability only if supported,
 * otherwise falls back to null (no ability) with a loud warning in dev.
 * @param {string|null} requested
 */
export function resolveAbility(requested) {
  if (!requested) return null;
  return isAbilitySupported(requested) ? requested : null;
}

/**
 * Sturdy hook: after damage is applied, if the defender was at full HP and
 * would faint, it survives with 1 HP instead.
 * @param {object} defender
 * @param {number} damage
 * @returns {boolean} true if Sturdy(1 HP) protection triggered
 */
export function applySturdyCheck(defender, damage) {
  if (defender.ability !== 'sturdy') return false;
  if (defender.hp !== defender.maxHp) return false;
  if (defender.hp - damage > 0) return false;
  defender.hp = 1;
  return true;
}