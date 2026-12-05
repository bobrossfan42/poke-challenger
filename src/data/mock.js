/**
 * MOCK DATA — Phase 1 placeholders ONLY.
 *
 * These stand-ins let the UI be built and demoed before real data exists.
 * They will be replaced in Phase 2 (PokéAPI normalization + historical
 * Generation III battle data) and Phase 4 (data-driven gym configuration).
 *
 * Nothing in src/engine, src/state, or production views should import this
 * module once real data sources exist. Sprites below point at the public
 * PokeAPI/sprites repository (Gen V Black/White animated) for preview only.
 */

const SPRITE_BASE =
  'https://raw.githubusercontent.com/PokeAPI/sprites/master/sprites/pokemon/versions/generation-v/black-white/animated';

/** Animated Gen V front sprite URL for a national dex number (placeholder). */
export function spriteUrl(id) {
  return `${SPRITE_BASE}/${id}.gif`;
}

/* ------------------------------------------------------------------ */
/* Gyms (placeholder — real config is data-driven in Phase 4)          */
/* ------------------------------------------------------------------ */

export const MOCK_GYMS = [
  {
    id: 'pewter',
    name: 'Pewter City Gym',
    leader: 'Leader Brock',
    types: ['rock'],
    description:
      'A rock-type Gym Challenge. Five Gym Trainers test your preparation before the Leader\u2019s three-Pokémon team.',
    trainerCount: 5,
    leaderTeamSize: 3,
    difficulty: 'Normal',
    status: 'ready', // 'ready' | 'soon'
  },
  {
    id: 'cerulean',
    name: 'Cerulean City Gym',
    leader: 'Leader Misty',
    types: ['water'],
    description: 'A water-type Gym Challenge. Coming in a future update.',
    trainerCount: 5,
    leaderTeamSize: 3,
    difficulty: 'Normal',
    status: 'soon',
  },
];

/* ------------------------------------------------------------------ */
/* Preparation pool (placeholder selection of battle-ready Pokémon)    */
/* ------------------------------------------------------------------ */

export const MOCK_POOL = [
  { id: 1, name: 'Bulbasaur', types: ['grass', 'poison'], level: 21, sprite: spriteUrl(1) },
  { id: 4, name: 'Charmander', types: ['fire'], level: 21, sprite: spriteUrl(4) },
  { id: 7, name: 'Squirtle', types: ['water'], level: 21, sprite: spriteUrl(7) },
  { id: 25, name: 'Pikachu', types: ['electric'], level: 22, sprite: spriteUrl(25) },
  { id: 74, name: 'Geodude', types: ['rock', 'ground'], level: 20, sprite: spriteUrl(74) },
  { id: 92, name: 'Gastly', types: ['ghost', 'poison'], level: 21, sprite: spriteUrl(92) },
  { id: 104, name: 'Cubone', types: ['ground'], level: 21, sprite: spriteUrl(104) },
  { id: 133, name: 'Eevee', types: ['normal'], level: 21, sprite: spriteUrl(133) },
  { id: 66, name: 'Machop', types: ['fighting'], level: 20, sprite: spriteUrl(66) },
];

/* ------------------------------------------------------------------ */
/* Recovery items (placeholder — exact rules open, see spec §2.5)      */
/* ------------------------------------------------------------------ */

export const MOCK_ITEMS = [
  { id: 'potion', name: 'Potion', description: 'Restores 20 HP. (Gen III effect)', count: 2 },
  { id: 'full-heal', name: 'Full Heal', description: 'Cures any status condition.', count: 1 },
];

/* ------------------------------------------------------------------ */
/* Pokédex preview (placeholder subset — all 151 arrive in Phase 2)    */
/* ------------------------------------------------------------------ */

export const MOCK_POKEDEX = [
  { id: 1, name: 'Bulbasaur', types: ['grass', 'poison'], sprite: spriteUrl(1) },
  { id: 4, name: 'Charmander', types: ['fire'], sprite: spriteUrl(4) },
  { id: 7, name: 'Squirtle', types: ['water'], sprite: spriteUrl(7) },
  { id: 25, name: 'Pikachu', types: ['electric'], sprite: spriteUrl(25) },
  { id: 54, name: 'Psyduck', types: ['water'], sprite: spriteUrl(54) },
  { id: 66, name: 'Machop', types: ['fighting'], sprite: spriteUrl(66) },
  { id: 74, name: 'Geodude', types: ['rock', 'ground'], sprite: spriteUrl(74) },
  { id: 92, name: 'Gastly', types: ['ghost', 'poison'], sprite: spriteUrl(92) },
  { id: 95, name: 'Onix', types: ['rock', 'ground'], sprite: spriteUrl(95) },
  { id: 104, name: 'Cubone', types: ['ground'], sprite: spriteUrl(104) },
  { id: 133, name: 'Eevee', types: ['normal'], sprite: spriteUrl(133) },
  { id: 143, name: 'Snorlax', types: ['normal'], sprite: spriteUrl(143) },
];

/* ------------------------------------------------------------------ */
/* Battle arena preview (placeholder — engine arrives in Phase 3)       */
/* ------------------------------------------------------------------ */

export const MOCK_BATTLE = {
  player: {
    name: 'Charizard',
    level: 24,
    types: ['fire', 'flying'],
    sprite: spriteUrl(6),
    hp: 214,
    maxHp: 214,
    moves: [
      { name: 'Flamethrower', type: 'fire', pp: 12, maxPp: 12 },
      { name: 'Air Slash', type: 'flying', pp: 13, maxPp: 13 },
      { name: 'Dig', type: 'ground', pp: 8, maxPp: 8 },
      { name: 'Slash', type: 'normal', pp: 15, maxPp: 15 },
    ],
  },
  opponent: {
    trainer: 'Gym Trainer Rocky',
    name: 'Onix',
    level: 22,
    types: ['rock', 'ground'],
    sprite: spriteUrl(95),
    hp: 190,
    maxHp: 190,
  },
  log: [
    'A Gym Challenge battle will appear here.',
    'Move selection, damage and AI arrive with the Phase 3 battle engine.',
  ],
};