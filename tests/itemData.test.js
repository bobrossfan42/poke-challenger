/**
 * Item presentation pipeline (Phase 4.3): icons fetched at build time,
 * Gen III descriptions, local-first URL resolution.
 */

import { describe, it, expect } from 'vitest';
import { existsSync } from 'node:fs';
import { resolve, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { itemDisplay, itemSpriteUrl, itemSpriteFallbackUrl, itemKeys } from '../src/data/items.js';
import { ITEM_CATALOG, itemSlugs } from '../src/engine/index.js';

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..');

describe('item display data', () => {
  it('every catalog item has a display record with a Gen III description', () => {
    for (const slug of itemKeys()) {
      const d = itemDisplay(slug);
      expect(d, slug).toBeTruthy();
      expect(d.name, slug).toBeTruthy();
      expect(d.description, slug).toMatch(/Pokémon|PP|status/i);
      expect(d.spriteUrl, slug).toBe(`/items/${slug}.png`);
    }
  });

  it('descriptions match the verified FireRed/LeafGreen bag text', () => {
    expect(itemDisplay('potion').description).toBe(
      'A spray-type wound medicine. It restores the HP of one Pokémon by 20 points.',
    );
    expect(itemDisplay('fullheal').description).toBe(
      'A spray-type medicine. It heals all the status problems of one Pokémon.',
    );
    expect(itemDisplay('ether').description).toBe(
      "Restores a selected move's PP by 10 points for one Pokémon.",
    );
  });

  it('unknown items are rejected, not approximated', () => {
    expect(itemDisplay('revive')).toBeNull();
    expect(itemSpriteUrl('master-ball')).toBeNull();
    expect(itemSpriteFallbackUrl('revive')).toBeNull();
  });

  it('fallback URLs point at the PokeAPI sprites repository', () => {
    expect(itemSpriteFallbackUrl('superpotion')).toBe(
      'https://raw.githubusercontent.com/PokeAPI/sprites/master/sprites/items/super-potion.png',
    );
  });

  it('icon assets exist in public/items for every catalog item (run npm run data:items)', () => {
    for (const slug of itemSlugs()) {
      expect(existsSync(resolve(ROOT, 'public/items', `${slug}.png`)), slug).toBe(true);
    }
  });

  it('display catalog and engine catalog never drift', () => {
    expect(itemKeys().sort()).toEqual(Object.keys(ITEM_CATALOG).sort());
  });
});