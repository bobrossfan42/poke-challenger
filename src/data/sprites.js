/**
 * Sprite reference layer (Phase 2).
 *
 * Primary: locally hosted Gen V Black/White animated sprites in
 * public/sprites/bw/ (downloaded by scripts/fetch-sprites.mjs).
 * Fallback: the public PokeAPI/sprites repository, used only if a local
 * file is missing (e.g. a fresh clone before assets are fetched).
 *
 * Sprites are presentation only — the battle engine never references them.
 */

const REMOTE_BASE =
  'https://raw.githubusercontent.com/PokeAPI/sprites/master/sprites/pokemon/versions/generation-v/black-white/animated';

/** Local path to a front sprite. */
export function frontSpritePath(id) {
  return `/sprites/bw/front/${id}.gif`;
}

/** Local path to a back sprite. */
export function backSpritePath(id) {
  return `/sprites/bw/back/${id}.gif`;
}

/** Remote fallback URL (PokeAPI/sprites repository). */
export function remoteSpriteUrl(id, back = false) {
  return back ? `${REMOTE_BASE}/back/${id}.gif` : `${REMOTE_BASE}/${id}.gif`;
}

/**
 * Create an <img> for a Pokémon sprite with remote fallback on error.
 * @param {number} id - national dex number
 * @param {{ back?: boolean, alt?: string, className?: string }} [options]
 * @returns {HTMLImageElement}
 */
export function pokemonSprite(id, { back = false, alt = '', className = '' } = {}) {
  const img = document.createElement('img');
  img.src = back ? backSpritePath(id) : frontSpritePath(id);
  img.alt = alt;
  img.loading = 'lazy';
  if (className) img.className = className;
  img.addEventListener('error', () => {
    img.src = remoteSpriteUrl(id, back);
  }, { once: true });
  return img;
}