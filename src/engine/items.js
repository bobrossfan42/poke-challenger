/**
 * Recovery item engine (Phase 4.3, spec §2.5).
 *
 * Generation III item rules — verified against Bulbapedia/Serebii/Pokémon
 * Database in the Phase 4.3 session:
 * - Potion:       restores the HP of one Pokémon by 20 points.
 *                 FRLG: "A spray-type wound medicine. It restores the HP of
 *                 one Pokémon by 20 points."
 * - Super Potion: restores 50 HP (same family).
 * - Full Heal:    heals all non-volatile status conditions AND confusion.
 *                 (Confusion cure arrived in Gen III — Gen I/II Full Heal did
 *                 NOT cure confusion.)
 *                 FRLG: "A spray-type medicine. It heals all the status
 *                 problems of one Pokémon."
 * - Ether:        restores a selected move's PP by 10 points.
 *                 FRLG: "Restores a selected move's PP by 10 points for one
 *                 Pokémon."
 *
 * Mainline battle usage rules implemented in battle.js:
 * - Using an item in battle consumes the user's turn (it is an action
 *   ordered by priority → Speed, like a move).
 * - Items apply to the user's OWN active Pokémon in single battles.
 * - Status conditions (sleep/paralysis/freeze) do NOT block item use; they
 *   block moves only. Flinch does consume the action.
 * - Wasted uses are possible in the mainline games (Potion at full HP,
 *   Ether on a full-PP move); those consume the item and the turn.
 * - Revives are NOT implemented — an item can never target a fainted
 *   Pokémon (rejected loudly, never approximated; spec §2.5: no revival
 *   mechanics without approval).
 */

export const ITEM_CATALOG = {
  potion: {
    slug: 'potion',
    name: 'Potion',
    spriteFile: 'potion.png',
    heal: 20,
    description: 'A spray-type wound medicine. It restores the HP of one Pokémon by 20 points.',
  },
  superpotion: {
    slug: 'superpotion',
    name: 'Super Potion',
    spriteFile: 'super-potion.png',
    heal: 50,
    description: 'A spray-type wound medicine. It restores the HP of one Pokémon by 50 points.',
  },
  fullheal: {
    slug: 'fullheal',
    name: 'Full Heal',
    spriteFile: 'full-heal.png',
    curesStatus: true,
    curesConfusion: true, // Gen III behavior (added this generation)
    description: 'A spray-type medicine. It heals all the status problems of one Pokémon.',
  },
  ether: {
    slug: 'ether',
    name: 'Ether',
    spriteFile: 'ether.png',
    ppRestore: 10,
    requiresMove: true,
    description: "Restores a selected move's PP by 10 points for one Pokémon.",
  },
};

/** True when the engine can fully execute this item. */
export function isImplementedItem(slug) {
  return Boolean(ITEM_CATALOG[slug]);
}

/** All implemented item slugs (tests/UI). */
export function itemSlugs() {
  return Object.keys(ITEM_CATALOG);
}

/**
 * Apply a recovery item's effect to a combatant.
 *
 * @param {object} params
 * @param {string} params.slug - catalog item slug
 * @param {object} params.target - the Pokémon receiving the effect
 *   (in single battles: the item user's active Pokémon)
 * @param {number} [params.moveIndex] - required by PP-restoring items
 *   (Ether): the move whose PP is restored
 * @returns {{ applied: boolean, reason?: string, healed?: number,
 *            ppRestored?: number, curedStatus?: string|null, curedConfusion?: boolean }}
 */
export function applyItem({ slug, target, moveIndex }) {
  const item = ITEM_CATALOG[slug];
  if (!item) {
    throw new Error(`Item "${slug}" is not implemented (rejected, not approximated — spec §4.2)`);
  }
  if (!target || target.fainted || target.hp <= 0) {
    // No revival mechanics without approval (spec §2.5).
    return { applied: false, reason: 'invalid-target' };
  }

  if (typeof item.heal === 'number') {
    const healed = Math.min(item.heal, target.maxHp - target.hp);
    target.hp = Math.min(target.maxHp, target.hp + item.heal);
    return { applied: true, healed };
  }

  if (item.curesStatus) {
    const curedStatus = target.status; // 'psn'|'brn'|'par'|'slp'|'frz'|null
    const curedConfusion = (target.confusionTurns ?? 0) > 0;
    target.status = null;
    target.sleepTurns = 0;
    if (item.curesConfusion) target.confusionTurns = 0;
    return { applied: true, curedStatus, curedConfusion };
  }

  if (typeof item.ppRestore === 'number') {
    if (!item.requiresMove) throw new Error(`Item "${slug}" missing requiresMove flag`);
    if (typeof moveIndex !== 'number' || !target.moves?.[moveIndex]) {
      return { applied: false, reason: 'move-required' };
    }
    const slot = target.moves[moveIndex];
    const ppRestored = Math.min(item.ppRestore, slot.maxPp - slot.pp);
    slot.pp = Math.min(slot.maxPp, slot.pp + item.ppRestore);
    return { applied: true, ppRestored };
  }

  throw new Error(`Item "${slug}" has no implemented effect`);
}