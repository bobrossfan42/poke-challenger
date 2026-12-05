/**
 * Data integrity tests (Phase 2).
 *
 * Validate the normalized local datasets used by the Pokédex and the
 * battle engine: the 151-species Pokédex, the Gen III move table, and
 * locally hosted sprites. These catch pipeline regressions and bad data
 * before they can reach the UI or engine.
 */

import { describe, it, expect } from 'vitest';
import { existsSync } from 'node:fs';
import { resolve } from 'node:path';
import pokedex from '../src/data/pokedex/pokedex-151.json';
import gen3 from '../src/data/gen3/gen3-moves.json';
import { GEN3_TYPES } from '../src/components/typeBadge.js';

const GEN3_TYPE_SET = new Set(GEN3_TYPES);

describe('pokedex-151 dataset', () => {
  it('contains exactly the original 151, in order', () => {
    expect(pokedex).toHaveLength(151);
    pokedex.forEach((mon, i) => {
      expect(mon.id).toBe(i + 1);
      expect(mon.generation).toBe(1);
      expect(mon.displayName.length).toBeGreaterThan(0);
    });
  });

  it('uses only the 17 Gen III types (no Fairy)', () => {
    for (const mon of pokedex) {
      expect(mon.types.length).toBeGreaterThan(0);
      for (const t of mon.types) {
        expect(GEN3_TYPE_SET.has(t), `${mon.name}: unknown type ${t}`).toBe(true);
        expect(t).not.toBe('fairy');
      }
    }
  });

  it('has plausible base stats for every species', () => {
    const keys = ['hp', 'attack', 'defense', 'specialAttack', 'specialDefense', 'speed'];
    for (const mon of pokedex) {
      for (const k of keys) {
        const v = mon.baseStats[k];
        expect(typeof v, `${mon.name}.${k}`).toBe('number');
        expect(v, `${mon.name}.${k}`).toBeGreaterThanOrEqual(1);
        expect(v, `${mon.name}.${k}`).toBeLessThanOrEqual(255);
      }
    }
  });

  it('has known-accurate reference entries', () => {
    const bulba = pokedex.find((m) => m.id === 1);
    expect(bulba.displayName).toBe('Bulbasaur');
    expect(bulba.types).toEqual(['grass', 'poison']);
    expect(bulba.baseStats).toEqual({
      hp: 45, attack: 49, defense: 49,
      specialAttack: 65, specialDefense: 65, speed: 45,
    });

    const mewtwo = pokedex.find((m) => m.id === 150);
    expect(mewtwo.baseStats.hp).toBe(106);
    expect(mewtwo.baseStats.specialAttack).toBe(154);

    // Gen VI Fairy retypes must not leak into the Gen III dataset.
    expect(pokedex.find((m) => m.id === 39).types).toEqual(['normal']); // Jigglypuff
    expect(pokedex.find((m) => m.id === 122).types).toEqual(['psychic']); // Mr. Mime

    // Every species has at least one ability and a Pokédex description.
    for (const mon of pokedex) {
      expect(mon.abilities.length, mon.name).toBeGreaterThan(0);
      expect(mon.description.length, mon.name).toBeGreaterThan(10);
    }
  });
});

describe('gen3-moves dataset', () => {
  it('has a plausible Gen III move count', () => {
    // Gen III has ~354 moves; our learnset-union rule yields 350+.
    expect(gen3.moves.length).toBeGreaterThanOrEqual(340);
    expect(gen3.count).toBe(gen3.moves.length);
  });

  it('every move uses a valid Gen III type or the typeless marker', () => {
    for (const move of gen3.moves) {
      if (move.type !== '???') {
        expect(GEN3_TYPE_SET.has(move.type.toLowerCase()), `${move.slug}: type ${move.type}`).toBe(true);
      }
      expect(move.type).not.toMatch(/fairy/i);
    }
  });

  it('derives Gen III category from type, never from modern per-move data', () => {
    const physical = new Set(['Normal', 'Fighting', 'Flying', 'Poison', 'Ground', 'Rock', 'Bug', 'Ghost', 'Steel']);
    for (const move of gen3.moves) {
      if (move.type === '???') continue;
      const expected = physical.has(move.type) ? 'Physical' : 'Special';
      expect(move.category, move.slug).toBe(expected);
    }
  });

  it('matches known Generation III reference values', () => {
    const find = (slug) => gen3.moves.find((m) => m.slug === slug);

    const flamethrower = find('flamethrower');
    expect(flamethrower.type).toBe('Fire');
    expect(flamethrower.basePower).toBe(95); // Gen III: 95 (modern: 90)
    expect(flamethrower.accuracy).toBe(100);
    expect(flamethrower.pp).toBe(15);
    expect(flamethrower.category).toBe('Special');
    expect(flamethrower.secondary).toMatchObject({ chance: 10, status: 'brn' });

    // Dig was 60 power in Gen II–III (not the modern 80/100).
    expect(find('dig').basePower).toBe(60);

    // Gen VI/IV rebalance drift guards (pret/pokeruby decomp + Serebii Gen III
    // AttackDex + PokémonDatabase change notes):
    expect(find('thunder').basePower).toBe(120); // modern: 110
    expect(find('icebeam').basePower).toBe(95); // modern: 90
    expect(find('surf').basePower).toBe(95); // modern: 90
    expect(find('lick').basePower).toBe(20); // modern: 30

    // Special damage rules.
    expect(find('seismictoss').basePower).toBe('level');
    expect(find('dragonrage')).toMatchObject({ basePower: 40, fixedDamage: true });

    // Gen II moves retyped to Fairy in Gen VI were Normal in Gen III.
    expect(find('charm').type).toBe('Normal');
    expect(find('moonlight').type).toBe('Normal');
    expect(find('sweetkiss').type).toBe('Normal');

    // Water Spout existed in Gen III (Wailmer/Wailord/Kyogre learnsets).
    expect(find('waterspout')).toBeDefined();

    // Gen IV+ moves are excluded.
    expect(find('roost')).toBeUndefined();
    expect(find('earthpower')).toBeUndefined();
    expect(find('woodhammer')).toBeUndefined();
  });

  it('damaging moves have power, accuracy and PP; status moves have PP', () => {
    for (const move of gen3.moves) {
      expect(move.pp, move.slug).toBeGreaterThan(0);
      if (typeof move.basePower === 'number' && move.basePower > 0) {
        expect(move.accuracy !== undefined, `${move.slug}: missing accuracy`).toBe(true);
      }
    }
  });
});

describe('local sprite assets', () => {
  it('serves front and back sprites for a sample of the roster', () => {
    for (const id of [1, 6, 25, 143, 150, 151]) {
      expect(existsSync(resolve('public/sprites/bw/front', `${id}.gif`)), `front #${id}`).toBe(true);
      expect(existsSync(resolve('public/sprites/bw/back', `${id}.gif`)), `back #${id}`).toBe(true);
    }
  });
});