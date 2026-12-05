/**
 * Trainer portrait resolution (Phase 4).
 *
 * Trainer battle portraits are authentic FireRed/LeafGreen assets fetched at
 * build time by scripts/fetch-trainers.mjs into public/trainers/frlg/
 * (served at /trainers/frlg/{classKey}.png). Same local-first pattern as
 * src/data/sprites.js for Pokémon sprites.
 *
 * Gym configs reference trainers by `sprite` key (see src/data/gyms/*.json);
 * keys are registered in scripts/fetch-trainers.mjs (TRAINER_CLASSES).
 */

const LOCAL_PREFIX = '/trainers/frlg';
const REMOTE_PREFIX =
  'https://raw.githubusercontent.com/pret/pokefirered/master/graphics/trainers/front_pics';

/** classKey → FRLG source filename (kept in sync with fetch-trainers.mjs). */
const SOURCE_FILES = {
  youngster: 'youngster_front_pic.png',
  lass: 'lass_front_pic.png',
  picnicker: 'picnicker_front_pic.png',
  schoolkid: 'school_kid_m_front_pic.png',
  cooltrainerf: 'cool_trainer_f_front_pic.png',
  brock: 'leader_brock_front_pic.png',
};

/**
 * URL for a trainer class sprite. Local copy first; the remote repository is
 * a fallback for dev checkouts that haven't run the fetch script yet.
 * @param {string} classKey - e.g. 'youngster', 'brock'
 * @returns {string|null} null when the key is unknown (rejected, not approximated)
 */
export function trainerSpriteUrl(classKey) {
  const file = SOURCE_FILES[classKey];
  if (!file) return null;
  return `${LOCAL_PREFIX}/${classKey}.png`;
}

/** Remote fallback URL (for missing local assets). */
export function trainerSpriteFallbackUrl(classKey) {
  const file = SOURCE_FILES[classKey];
  if (!file) return null;
  return `${REMOTE_PREFIX}/${file}`;
}

/** All registered class keys (for tests/UI). */
export function trainerSpriteKeys() {
  return Object.keys(SOURCE_FILES);
}