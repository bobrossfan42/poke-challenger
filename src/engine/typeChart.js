/**
 * Generation III type effectiveness (spec §4.2).
 *
 * Data: src/data/gen3/type-chart.json — 17 types, no Fairy. Verified
 * cell-by-cell against FRLG-era chart sources (see file meta).
 *
 * This module is lookup only; no battle state.
 */

import chartData from '../data/gen3/type-chart.json' with { type: 'json' };

const CHART = chartData.chart;

/**
 * Canonical type casing for the engine: the JSON chart is Title-Case
 * ('Fire', 'Steel'); Pokédex records use lowercase ('fire', 'steel').
 * Every chart lookup normalizes its inputs here so any casing works.
 * @param {string} type
 * @returns {string} Title-Case type name ('???' passes through)
 */
function normalizeType(type) {
  if (typeof type !== 'string' || type === '???') return type;
  return type.charAt(0).toUpperCase() + type.slice(1).toLowerCase();
}

/** All 17 Gen III attacking types. */
export const GEN3_TYPES = Object.keys(CHART);

/** Types whose moves are Physical in Gen III (category is by type). */
export const PHYSICAL_TYPES = new Set(chartData.meta.physicalTypes);

/**
 * Multiplier of a single attacking type against a single defending type.
 * @param {string} attackType - e.g. 'Fire'
 * @param {string} defendType - e.g. 'Water'
 * @returns {number} 0 | 0.5 | 1 | 2
 */
export function effectiveness(attackType, defendType) {
  const row = CHART[normalizeType(attackType)];
  if (!row) return 1; // typeless ('???') moves are always neutral
  const value = row[normalizeType(defendType)];
  return value === undefined ? 1 : value;
}

/**
 * Combined multiplier against a (possibly dual-type) defender.
 * @param {string} attackType
 * @param {string[]} defenderTypes
 * @returns {number}
 */
export function typeEffectiveness(attackType, defenderTypes) {
  return defenderTypes.reduce((mult, t) => mult * effectiveness(attackType, t), 1);
}

/**
 * Case-insensitive membership test for a (possibly dual) type list.
 * Used by the STAB check so lowercase combatant types match Title-Case moves.
 */
export function hasType(types, type) {
  if (!Array.isArray(types)) return false;
  const norm = normalizeType(type);
  return types.some((t) => normalizeType(t) === norm);
}

/** Gen III physical/special classification is determined by move type. */
export function categoryForType(type) {
  const t = normalizeType(type);
  if (t === '???') return null; // typeless (e.g. Struggle, confusion damage)
  return PHYSICAL_TYPES.has(t) ? 'Physical' : 'Special';
}