/**
 * Stat stages (-6..+6) and their Gen III multipliers (spec §4.2).
 *
 *   +n: (2+n)/2      →  +1:1.5  +2:2  +3:2.5  +4:3  +5:3.5  +6:4
 *   -n: 2/(2+n)      →  -1:2/3  -2:1/2 -3:2/5  -4:1/3  -5:2/7  -6:1/4
 *
 * Stages are temporary battle effects: they reset when an encounter
 * ends (spec §2.4) and reset on switch in battle.
 */

export const STAGE_MIN = -6;
export const STAGE_MAX = 6;

export function clampStage(stage) {
  return Math.max(STAGE_MIN, Math.min(STAGE_MAX, Math.trunc(stage)));
}

/**
 * Multiplier applied to a stat at a given stage.
 * @param {number} stage -6..6
 * @returns {number}
 */
export function stageMultiplier(stage) {
  const s = clampStage(stage);
  if (s >= 0) return (2 + s) / 2;
  return 2 / (2 - s);
}

/**
 * Apply a stat stage to a combatant's live stat, respecting caps.
 * Returns the number of stages actually changed.
 */
export function applyStageChange(combatant, statKey, delta) {
  const current = combatant.statStages[statKey] ?? 0;
  const next = clampStage(current + delta);
  const changed = next - current;
  combatant.statStages[statKey] = next;
  return changed;
}

/** Effective stat value including stage multiplier (floored). */
export function effectiveStat(combatant, statKey) {
  const base = combatant.stats[statKey];
  const mult = stageMultiplier(combatant.statStages?.[statKey] ?? 0);
  return Math.max(1, Math.floor(base * mult));
}