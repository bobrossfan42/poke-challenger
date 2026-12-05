/**
 * Engine public surface. The UI (Phase 4) imports from here; the engine
 * never imports UI, Firebase, or network modules.
 */

export { createRng, createUnseededRng } from './rng.js';
export { getMove, catalogSlugs, isImplemented } from './moveCatalog.js';
export { createCombatant, Battle, simulateBattle } from './battle.js';
export {
  typeEffectiveness,
  effectiveness,
  categoryForType,
  GEN3_TYPES,
  PHYSICAL_TYPES,
} from './typeChart.js';
export { calculateStats, calculateStat, natureModifier, baseStatTotal } from './stats.js';
export { stageMultiplier, clampStage, applyStageChange, effectiveStat } from './statStages.js';
export { calculateDamage, rollCritical } from './damage.js';
export {
  applyStatus,
  checkStatusGate,
  checkConfusion,
  residualDamage,
  effectiveSpeed,
} from './statusEffects.js';
export { isAbilitySupported, resolveAbility, applySturdyCheck } from './abilities.js';
export { applyItem, isImplementedItem, itemSlugs, ITEM_CATALOG } from './items.js';
export { scoreMove, chooseMove } from './ai.js';