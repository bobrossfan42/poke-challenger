/**
 * Gym configuration tests (Phase 4.1).
 *
 * The gym config is data-driven (spec §2.1): these tests enforce its schema
 * and cross-check every reference against the validated Phase 2/3 datasets
 * and the move catalog — a config that references an unknown species, an
 * unimplemented move, or breaks the encounter structure fails loudly here.
 */

import { describe, it, expect } from 'vitest';
import { readFileSync, existsSync } from 'node:fs';
import { resolve } from 'node:path';

import pewter from '../src/data/gyms/pewter-gym.json' with { type: 'json' };
import pokedex from '../src/data/pokedex/pokedex-151.json' with { type: 'json' };
import { getMove, isImplemented } from '../src/engine/moveCatalog.js';
import { createCombatant } from '../src/engine/battle.js';
import { trainerSpriteUrl, trainerSpriteKeys } from '../src/data/trainerSprites.js';
import { TRAINER_CLASSES } from '../scripts/fetch-trainers.mjs';

const DEX_IDS = new Set(pokedex.map((p) => p.id));

function loadGym(file) {
  const raw = readFileSync(resolve(process.cwd(), `src/data/gyms/${file}`), 'utf8');
  return JSON.parse(raw);
}

describe('pewter-gym.json schema', () => {
  const gym = pewter;

  it('has the top-level sections', () => {
    expect(gym.meta.id).toBe('pewter');
    expect(gym.gym.id).toBe('pewter');
    expect(gym.gym.specialty).toBe('Rock');
    expect(Array.isArray(gym.playerPool)).toBe(true);
    expect(Array.isArray(gym.itemAllotment)).toBe(true);
    expect(Array.isArray(gym.encounters)).toBe(true);
  });

  it('defines exactly three encounters: two trainers then the leader', () => {
    expect(gym.encounters).toHaveLength(3);
    const trainers = gym.encounters.filter((e) => e.kind === 'trainer');
    const leaders = gym.encounters.filter((e) => e.kind === 'leader');
    expect(trainers).toHaveLength(2);
    expect(leaders).toHaveLength(1);
    // Linear order, fixed sequence (spec §2.3): indices 1..3, leader last.
    expect(gym.encounters.map((e) => e.index)).toEqual([1, 2, 3]);
    expect(gym.encounters[2].kind).toBe('leader');
  });

  it('no species repeats across encounters (route variety)', () => {
    const ids = gym.encounters.flatMap((e) => e.team.map((m) => m.speciesId));
    expect(new Set(ids).size).toBe(ids.length);
  });

  it('trainer teams are 1–2 Pokémon; the leader fields exactly 3', () => {
    for (const enc of gym.encounters) {
      expect(enc.team.length).toBeGreaterThanOrEqual(1);
      if (enc.kind === 'trainer') {
        expect(enc.team.length).toBeLessThanOrEqual(2);
      } else {
        expect(enc.team).toHaveLength(3);
      }
      expect(enc.trainer?.name).toBeTruthy();
      expect(enc.intro).toBeTruthy();
      expect(enc.defeat).toBeTruthy();
    }
  });

  it('every referenced species exists in the 151 Pokédex', () => {
    const refs = [
      ...gym.playerPool.map((p) => p.speciesId),
      ...gym.encounters.flatMap((e) => e.team.map((m) => m.speciesId)),
    ];
    expect(refs.length).toBeGreaterThan(0);
    for (const id of refs) {
      expect(DEX_IDS.has(id), `species ${id} missing from pokedex-151`).toBe(true);
    }
  });

  it('the player pool is Gen 1 only, with no shared evolution lines', () => {
    // Gen 1 / Kanto constraint: every selectable species is #1–#151.
    for (const p of gym.playerPool) {
      expect(p.speciesId, `species ${p.speciesId} is not Gen 1`).toBeLessThanOrEqual(151);
    }

    // No two pool members may share an evolution family: starters stay at
    // their first evolution, and second-stage evolutions are allowed but
    // never alongside another member of the same line.
    const FAMILY_OF = {
      1: 'bulbasaur', 2: 'bulbasaur', 3: 'bulbasaur',
      4: 'charmander', 5: 'charmander', 6: 'charmander',
      7: 'squirtle', 8: 'squirtle', 9: 'squirtle',
      16: 'pidgey', 17: 'pidgey', 18: 'pidgey',
      19: 'rattata', 20: 'rattata',
      25: 'pikachu', 26: 'pikachu',
      133: 'eevee', 134: 'eevee', 135: 'eevee', 136: 'eevee',
      69: 'bellsprout', 70: 'bellsprout', 71: 'bellsprout',
      74: 'geodude', 75: 'geodude', 76: 'geodude',
      92: 'gastly', 93: 'gastly', 94: 'gastly',
      109: 'koffing', 110: 'koffing',
      81: 'magnemite', 82: 'magnemite',
      63: 'abra', 64: 'abra', 65: 'abra',
      66: 'machop', 67: 'machop', 68: 'machop',
      48: 'venonat', 49: 'venonat',
      147: 'dratini', 148: 'dratini', 149: 'dratini',
      58: 'growlithe', 59: 'growlithe',
      111: 'rhyhorn', 112: 'rhyhorn',
      142: 'aerodactyl',
      115: 'kangaskhan',
      43: 'oddish', 44: 'oddish', 45: 'oddish',
      131: 'lapras',
    };
    const seen = new Set();
    for (const p of gym.playerPool) {
      const fam = FAMILY_OF[p.speciesId];
      expect(fam, `no evolution family mapped for species ${p.speciesId}`).toBeTruthy();
      expect(seen.has(fam), `evolution line "${fam}" appears twice in the pool`).toBe(false);
      seen.add(fam);
    }
  });

  it('every move is cataloged, implemented, and within the 4-move limit', () => {
    const all = [
      ...gym.playerPool.flatMap((p) => p.moves),
      ...gym.encounters.flatMap((e) => e.team.flatMap((m) => m.moves)),
    ];
    expect(all.length).toBeGreaterThan(0);
    for (const slug of all) {
      expect(isImplemented(slug), `move "${slug}" is not implemented`).toBe(true);
      expect(getMove(slug), `move "${slug}" failed catalog lookup`).toBeTruthy();
    }
    for (const mon of [...gym.playerPool, ...gym.encounters.flatMap((e) => e.team)]) {
      expect(mon.moves.length).toBeGreaterThanOrEqual(1);
      expect(mon.moves.length).toBeLessThanOrEqual(4);
    }
  });

  it('only implemented abilities are assigned; others are absent (null)', () => {
    const allowed = new Set(['sturdy', 'levitate']);
    const all = [...gym.playerPool, ...gym.encounters.flatMap((e) => e.team)];
    for (const mon of all) {
      if (mon.ability !== undefined && mon.ability !== null) {
        expect(allowed.has(mon.ability), `ability "${mon.ability}" not implemented`).toBe(true);
      }
    }
  });

  it('levels are sane and trainer difficulty rises toward the leader', () => {
    for (const p of gym.playerPool) {
      expect(p.level).toBeGreaterThanOrEqual(5);
      expect(p.level).toBeLessThanOrEqual(100);
    }
    const leaderLevels = gym.encounters[2].team.map((m) => m.level);
    for (const enc of gym.encounters.slice(0, 2)) {
      for (const mon of enc.team) {
        // Route trainers stay below the leader's levels.
        expect(mon.level).toBeLessThan(Math.min(...leaderLevels));
      }
    }
  });

  it('fixed item allotment totals a small, limited supply', () => {
    const total = gym.itemAllotment.reduce((sum, i) => sum + i.quantity, 0);
    expect(total).toBeGreaterThanOrEqual(2);
    expect(total).toBeLessThanOrEqual(5);
    for (const entry of gym.itemAllotment) {
      expect(['potion', 'superpotion', 'fullheal', 'ether']).toContain(entry.item);
      expect(entry.quantity).toBeGreaterThan(0);
    }
  });

  it('every config entry builds a valid engine combatant', () => {
    // The ultimate integration check: if the engine accepts every team,
    // species/moves/abilities all resolve.
    for (const p of gym.playerPool) {
      const c = createCombatant({ ...p, side: 'player' });
      expect(c.maxHp).toBeGreaterThan(0);
      expect(c.moves).toHaveLength(p.moves.length);
    }
    for (const enc of gym.encounters) {
      for (const mon of enc.team) {
        const c = createCombatant({ ...mon, side: 'opponent' });
        expect(c.maxHp).toBeGreaterThan(0);
      }
    }
  });
});

describe('trainer sprites', () => {
  it('every trainer in the config has a resolvable sprite key', () => {
    for (const enc of pewter.encounters) {
      const key = enc.trainer.sprite;
      expect(key, `${enc.trainer.name} has no sprite key`).toBeTruthy();
      expect(trainerSpriteKeys(), `sprite key "${key}" unknown`).toContain(key);
      expect(trainerSpriteUrl(key)).toContain(`/trainers/frlg/${key}.png`);
    }
  });

  it('fetched sprite files exist in public/trainers/frlg/', () => {
    // Catches "config references a class nobody fetched".
    for (const key of new Set(pewter.encounters.map((e) => e.trainer.sprite))) {
      const file = resolve(process.cwd(), `public/trainers/frlg/${key}.png`);
      expect(existsSync(file), `missing trainer sprite: ${file}`).toBe(true);
    }
  });

  it('the fetch script and the app resolver agree on class keys', () => {
    expect(Object.keys(TRAINER_CLASSES).sort()).toEqual(trainerSpriteKeys().sort());
  });
});

describe('gym config loader', () => {
  it('loads the same content as the direct import', () => {
    expect(loadGym('pewter-gym.json')).toEqual(pewter);
  });
});