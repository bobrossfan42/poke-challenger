/**
 * Deterministic rule-based opponent AI (spec §4.3):
 * "Opponent AI should use deterministic, rule-based decisions. Generative AI
 *  must not control combat calculations or battle outcomes."
 *
 * Scoring model (pure, no randomness — ties broken by catalog order):
 *   damaging move  → expected damage ≈ power × type effectiveness × STAB
 *                    × accuracy, discounted by remaining-PP scarcity.
 *   status move    → modest score, higher when the target has no status yet.
 *   stat-change    → small score (setup is a risk).
 * If no move has PP, the engine forces Struggle (handled in battle.js).
 */

import { getMove } from './moveCatalog.js';
import { typeEffectiveness } from './typeChart.js';

/**
 * Estimate a move's expected value for the AI's active combatant.
 * @param {object} move - catalog move
 * @param {object} user - active combatant (uses it)
 * @param {object} target - foe combatant
 * @returns {number}
 */
export function scoreMove(move, user, target) {
  const effect = move.effect ?? { kind: 'damaging' };

  if (effect.kind === 'damaging' || effect.kind === 'confusion') {
    const power = typeof move.basePower === 'number' ? move.basePower : 0;
    if (power <= 0) return 1; // status-only damaging move (none in v1)
    let eff = 1;
    if (!move.typeless) {
      eff = typeEffectiveness(move.type, target.types);
      if (eff === 0) return 0; // useless — e.g. Ground vs Levitate/Flying
    }
    const stab = !move.typeless && user.types.includes(move.type) ? 1.5 : 1;
    const acc = move.accuracy === 'always' ? 100 : typeof move.accuracy === 'number' ? move.accuracy : 100;
    return power * eff * stab * (acc / 100);
  }

  if (effect.kind === 'status') {
    if (target.status) return 0; // already statused — wasted
    // Inflicting a status is worth roughly a weak neutral hit; sleep more.
    return effect.status === 'slp' ? 45 : 35;
  }

  if (effect.kind === 'statChange') {
    // Lowering the foe helps; raising self is speculative. Small value.
    return effect.target === 'foe' && effect.stages < 0 ? 20 : 10;
  }

  return 5;
}

/**
 * Choose a move index for the given side.
 * @param {object} opts
 * @param {object} opts.user - AI's active combatant
 * @param {object} opts.target - player's active combatant
 * @param {Array}  opts.moves  - user's move slots [{slug, pp, maxPp}, ...]
 * @returns {number} move index, or -1 meaning "struggle" (no PP anywhere)
 */
export function chooseMove({ user, target, moves }) {
  const usable = moves
    .map((slot, index) => ({ slot, index, move: getMove(slot.slug) }))
    .filter((c) => c.move && c.slot.pp > 0);

  if (usable.length === 0) return -1; // struggle

  let best = usable[0];
  let bestScore = -Infinity;
  for (const candidate of usable) {
    const score = scoreMove(candidate.move, user, target);
    // Deterministic: strict > comparison keeps earliest index on ties.
    if (score > bestScore) {
      best = candidate;
      bestScore = score;
    }
  }
  return best.index;
}