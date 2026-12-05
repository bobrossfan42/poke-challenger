/**
 * Type badge component — Generation III type list (17 types, no Fairy).
 * Rendering only; type logic (effectiveness chart) lives in the engine (Phase 3).
 */

/** All 17 Generation III types. */
export const GEN3_TYPES = [
  'normal', 'fire', 'water', 'grass', 'electric', 'ice',
  'fighting', 'poison', 'ground', 'flying', 'psychic', 'bug',
  'rock', 'ghost', 'dragon', 'dark', 'steel',
];

/**
 * Create a single type badge element.
 * @param {string} type - one of the 17 Gen III type names
 * @returns {HTMLElement}
 */
export function typeBadge(type) {
  const el = document.createElement('span');
  el.className = 'type-badge';
  el.style.backgroundColor = `var(--type-${type})`;
  el.textContent = type;
  el.title = `${type[0].toUpperCase()}${type.slice(1)} type`;
  return el;
}

/**
 * Create a row of type badges for a Pokémon.
 * @param {string[]} types
 * @returns {HTMLElement}
 */
export function typeBadges(types) {
  const wrap = document.createElement('div');
  wrap.className = 'type-badges';
  for (const t of types) wrap.appendChild(typeBadge(t));
  return wrap;
}