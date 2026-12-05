/**
 * Recovery-item icon resolution (Phase 4.3).
 *
 * Icons are fetched at build time by scripts/fetch-items.mjs into
 * public/items/ (served at /items/{slug}.png). Same local-first pattern as
 * src/data/sprites.js and src/data/trainerSprites.js.
 *
 * Item definitions (names, Gen III descriptions, effects) live in
 * src/engine/items.js — this module only resolves presentation assets, so
 * mechanics stay in the engine and never import UI concerns.
 */

import { ITEM_CATALOG } from '../engine/items.js';

const LOCAL_PREFIX = '/items';
const REMOTE_PREFIX =
  'https://raw.githubusercontent.com/PokeAPI/sprites/master/sprites/items';

/**
 * URL for an item icon. Local copy first; the remote repository is a
 * fallback for dev checkouts that haven't run the fetch script yet.
 * @param {string} slug - catalog slug, e.g. 'potion'
 * @returns {string|null} null when the item is unknown (rejected, not approximated)
 */
export function itemSpriteUrl(slug) {
  if (!Object.hasOwn(ITEM_CATALOG, slug)) return null;
  return `${LOCAL_PREFIX}/${slug}.png`;
}

/** Remote fallback URL (for missing local assets). */
export function itemSpriteFallbackUrl(slug) {
  const item = ITEM_CATALOG[slug];
  if (!item?.spriteFile) return null;
  return `${REMOTE_PREFIX}/${item.spriteFile}`;
}

/**
 * Bag display data for the UI: name, Gen III description, icon URLs.
 * @param {string} slug
 * @returns {{ slug, name, description, spriteUrl, fallbackUrl }|null}
 */
export function itemDisplay(slug) {
  const item = ITEM_CATALOG[slug];
  if (!item) return null;
  return {
    slug,
    name: item.name,
    description: item.description,
    spriteUrl: itemSpriteUrl(slug),
    fallbackUrl: itemSpriteFallbackUrl(slug),
  };
}

/** All catalog slugs (for tests/UI). */
export function itemKeys() {
  return Object.keys(ITEM_CATALOG);
}