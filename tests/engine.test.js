/**
 * Battle engine unit tests (Phase 3).
 *
 * Reference values are hand-computed from the documented Gen III formulas
 * or taken from the validated Phase 2 datasets — never copied from engine
 * output (that would be circular).
 */

import { describe, it, expect } from 'vitest';
import { createRng } from '../src/engine/rng.js';
import {
  typeEffectiveness,
  effectiveness,
  categoryForType,
  GEN3_TYPES,
} from '../src/engine/typeChart.js';
import { calculateStats } from '../src/engine/stats.js';
import { stageMultiplier, clampStage, applyStageChange } from '../src/engine/statStages.js';
import { calculateDamage } from '../src/engine/damage.js';
import {
  applyStatus,
  checkStatusGate,
  residualDamage,
  effectiveSpeed,
} from '../src/engine/statusEffects.js';
import { getMove, catalogSlugs } from '../src/engine/moveCatalog.js';

/* A deterministic rng stub: always returns the most favourable value. */
const maxRng = {
  next: () => 0.999,
  int: (m) => m - 1,
  range: (min, max) => max,
  chance: (n, d = 100) => n >= d,
  shuffle: (a) => a,
};
const minRng = {
  next: () => 0,
  int: () => 0,
  range: (min) => min,
  chance: (n, d = 100) => n > 0,
  shuffle: (a) => a,
};

describe('rng', () => {
  it('is deterministic for a given seed', () => {
    const a = createRng(42);
    const b = createRng(42);
    const seqA = Array.from({ length: 50 }, () => a.next());
    const seqB = Array.from({ length: 50 }, () => b.next());
    expect(seqA).toEqual(seqB);
  });

  it('respects range bounds', () => {
    const rng = createRng(7);
    for (let i = 0; i < 500; i++) {
      const v = rng.range(85, 100);
      expect(v).toBeGreaterThanOrEqual(85);
      expect(v).toBeLessThanOrEqual(100);
    }
  });

  it('chance() approximates its probability', () => {
    const rng = createRng(123);
    let hits = 0;
    for (let i = 0; i < 10000; i++) if (rng.chance(1, 4)) hits++;
    expect(hits / 10000).toBeCloseTo(0.25, 1);
  });
});

describe('type chart (Gen III)', () => {
  it('has exactly the 17 Gen III types, no Fairy', () => {
    expect(GEN3_TYPES).toHaveLength(17);
    expect(GEN3_TYPES).not.toContain('fairy');
    expect(GEN3_TYPES).not.toContain('Fairy');
  });

  it('all multipliers are from {0, 0.5, 1, 2}', () => {
    for (const atk of GEN3_TYPES) {
      for (const def of GEN3_TYPES) {
        expect([0, 0.5, 1, 2]).toContain(effectiveness(atk, def));
      }
    }
  });

  it('matches verified Gen III reference cells', () => {
    // Gen III specifics (Bulbapedia/pokenoha verified):
    expect(effectiveness('Poison', 'Steel')).toBe(0); // Steel immune to Poison (Gen III already)
    expect(effectiveness('Ghost', 'Steel')).toBe(0.5); // Steel kept Ghost resist until Gen VI
    expect(effectiveness('Dark', 'Steel')).toBe(0.5); // ...and Dark resist
    expect(effectiveness('Steel', 'Ice')).toBe(2); // Steel-type moves are 2x vs Ice
    expect(effectiveness('Ice', 'Steel')).toBe(0.5); // ...and Steel resists Ice (all gens)
    expect(effectiveness('Dark', 'Ghost')).toBe(2); // Ghost weak to Dark
    expect(effectiveness('Fighting', 'Dark')).toBe(2);
    expect(effectiveness('Ground', 'Rock')).toBe(2);
    expect(effectiveness('Bug', 'Dark')).toBe(2);
    // Classic immunities:
    expect(effectiveness('Electric', 'Ground')).toBe(0);
    expect(effectiveness('Normal', 'Ghost')).toBe(0);
    expect(effectiveness('Psychic', 'Dark')).toBe(0);
    expect(effectiveness('Ground', 'Flying')).toBe(0);
    // No Fairy anywhere:
    expect(effectiveness('Fire', 'Fairy')).toBe(1);
    expect(effectiveness('Fairy', 'Dragon')).toBe(1);
  });

  it('multiplies across dual types', () => {
    // Ground vs Flying/Poison (Fly? no) — use Ground vs Flying: 0 × ...
    expect(typeEffectiveness('Ground', ['Flying', 'Bug'])).toBe(0);
    // Water vs Grass/Poison (e.g. Victreebel line): Water→Grass 0.5 × Water→Poison 1 = 0.5
    expect(typeEffectiveness('Water', ['Grass', 'Poison'])).toBe(0.5);
    // Ice vs Flying/Flying? — Grass/Flying: Ice 2 × 2 = 4
    expect(typeEffectiveness('Ice', ['Grass', 'Flying'])).toBe(4);
  });

  it('derives category from type (Gen III split)', () => {
    expect(categoryForType('Fire')).toBe('Special');
    expect(categoryForType('Steel')).toBe('Physical');
    expect(categoryForType('???')).toBeNull();
  });
});

describe('Gen III stat formulas', () => {
  it('matches hand-computed references (IV 31, EV 0, neutral)', () => {
    // Bulbasaur Lv21: HP floor((90+31)*21/100)+21+10 = 25+31 = 56
    // attack floor((98+31)*21/100)+5 = 27+5 = 32
    const bulba = calculateStats(
      { hp: 45, attack: 49, defense: 49, specialAttack: 65, specialDefense: 65, speed: 45 },
      21,
    );
    expect(bulba.hp).toBe(56);
    expect(bulba.attack).toBe(32);

    // Mewtwo Lv100 sp.ATK: floor((308+31)*100/100)+5 = 344
    const mewtwo = calculateStats(
      { hp: 106, attack: 110, defense: 90, specialAttack: 154, specialDefense: 90, speed: 130 },
      100,
    );
    expect(mewtwo.specialAttack).toBe(344);
    // HP: floor((2·106+31)·100/100) + 100 + 10 = 243 + 110 = 353
    expect(mewtwo.hp).toBe(353);
  });

  it('applies nature modifiers', () => {
    const base = { hp: 45, attack: 49, defense: 49, specialAttack: 65, specialDefense: 65, speed: 45 };
    const mods = calculateStats(base, 100, { nature: { boost: 'attack', decrease: 'speed' } });
    const neutral = calculateStats(base, 100);
    expect(mods.attack).toBe(Math.floor(neutral.attack * 1.1));
    expect(mods.speed).toBe(Math.floor(neutral.speed * 0.9));
    expect(mods.defense).toBe(neutral.defense);
  });
});

describe('stat stages', () => {
  it('uses the Gen III multiplier table', () => {
    expect(stageMultiplier(0)).toBe(1);
    expect(stageMultiplier(1)).toBe(1.5);
    expect(stageMultiplier(6)).toBe(4);
    expect(stageMultiplier(-1)).toBeCloseTo(2 / 3);
    expect(stageMultiplier(-6)).toBeCloseTo(0.25);
  });

  it('clamps to ±6 and accumulates', () => {
    expect(clampStage(9)).toBe(6);
    expect(clampStage(-9)).toBe(-6);
    const mon = { statStages: { attack: 0 } };
    applyStageChange(mon, 'attack', -1);
    applyStageChange(mon, 'attack', -1);
    expect(mon.statStages.attack).toBe(-2);
    // Cannot go below -6
    for (let i = 0; i < 10; i++) applyStageChange(mon, 'attack', -1);
    expect(mon.statStages.attack).toBe(-6);
  });
});

describe('damage formula (Gen III)', () => {
  const attacker = {
    level: 21,
    types: ['normal'],
    status: null,
    stats: { hp: 50, attack: 100, defense: 100, specialAttack: 100, specialDefense: 100, speed: 100 },
    statStages: { attack: 0, defense: 0, specialAttack: 0, specialDefense: 0, speed: 0 },
  };
  const defender = {
    types: ['rock'],
    stats: { hp: 50, attack: 100, defense: 100, specialAttack: 100, specialDefense: 100, speed: 100 },
    statStages: { attack: 0, defense: 0, specialAttack: 0, specialDefense: 0, speed: 0 },
  };

  const tackle = { slug: 'tackle', type: 'Normal', basePower: 35, category: 'Physical', accuracy: 'always' };

  it('computes the base formula exactly: Lv21, 35 BP, 100/100 → 9, then modifiers', () => {
    // ((2*21/5+2)=10) * 35 * 100/100 = 350; 350/50 = 7; +2 = 9.
    // Attacker is Fighting-type (no STAB on Normal Tackle) so the raw
    // formula + effectiveness multiplier are isolated.
    const nonStabAttacker = { ...attacker, types: ['fighting'] };
    const result = calculateDamage({
      attacker: nonStabAttacker,
      defender,
      move: tackle,
      rng: maxRng, // random factor 100%, no crit
    });
    // Normal vs Rock = 0.5 → floor(9 × 0.5) = 4.
    expect(result.effectiveness).toBe(0.5);
    expect(result.damage).toBe(4);
  });

  it('applies STAB ×1.5', () => {
    const stabAttacker = { ...attacker, types: ['normal'] };
    // vs pure Normal defender: floor(9 * 1.5) = 13
    const result = calculateDamage({
      attacker: stabAttacker,
      defender: { ...defender, types: ['normal'] },
      move: tackle,
      rng: maxRng,
    });
    expect(result.damage).toBe(13);
  });

  it('burn halves physical damage', () => {
    const burned = { ...attacker, status: 'brn' };
    const result = calculateDamage({
      attacker: burned,
      defender: { ...defender, types: ['normal'] },
      move: tackle,
      rng: maxRng,
    });
    // base 9 → STAB 13 → burn floor(13/2)=6
    expect(result.damage).toBe(6);
  });

  it('critical doubles damage (Gen III ×2)', () => {
    const critRng = { ...maxRng, chance: () => true };
    const result = calculateDamage({
      attacker,
      defender: { ...defender, types: ['normal'] },
      move: tackle,
      rng: critRng,
    });
    // 9 → STAB 13 → crit 26
    expect(result.crit).toBe(true);
    expect(result.damage).toBe(26);
  });

  it('immunities deal zero (Ground immunity + Levitate)', () => {
    const groundMove = { slug: 'earthquake', type: 'Ground', basePower: 100, category: 'Physical' };
    const flying = { ...defender, types: ['flying'] };
    const result = calculateDamage({ attacker, defender: flying, move: groundMove, rng: maxRng });
    expect(result.damage).toBe(0);
    expect(result.effectiveness).toBe(0);

    const levitating = { ...defender, types: ['ground', 'steel'], ability: 'levitate' };
    const result2 = calculateDamage({ attacker, defender: levitating, move: groundMove, rng: maxRng });
    expect(result2.damage).toBe(0);
  });

  it('random factor stays within 85–100%', () => {
    const results = new Set();
    const rng = createRng(99);
    for (let i = 0; i < 200; i++) {
      const r = calculateDamage({
        attacker,
        defender: { ...defender, types: ['normal'] },
        move: tackle,
        rng,
      });
      if (r.crit) continue; // crits are tested separately; this checks the random factor only
      results.add(r.damage);
    }
    // With STAB 13: 85%→11, 100%→13 → at most {11,12,13}
    for (const d of results) expect([11, 12, 13]).toContain(d);
  });
});

describe('status effects (Gen III)', () => {
  const mon = (types = ['normal'], extra = {}) => ({
    types,
    status: null,
    sleepTurns: 0,
    confusionTurns: 0,
    hp: 100,
    maxHp: 100,
    fainted: false,
    stats: { speed: 100 },
    ...extra,
  });

  it('respects type immunities', () => {
    expect(applyStatus(mon(['electric']), 'par', maxRng)).toMatchObject({ applied: false, reason: 'type-immune' });
    expect(applyStatus(mon(['fire']), 'brn', maxRng)).toMatchObject({ applied: false, reason: 'type-immune' });
    expect(applyStatus(mon(['steel']), 'psn', maxRng)).toMatchObject({ applied: false, reason: 'type-immune' });
    expect(applyStatus(mon(['grass']), 'slp', maxRng).applied).toBe(true); // no powder immunity in Gen III
  });

  it('sleep lasts 1–4 turns (Gen III counter 2–5)', () => {
    const rng = createRng(5);
    const sleeper = mon();
    const res = applyStatus(sleeper, 'slp', rng);
    expect(res.applied).toBe(true);
    expect(sleeper.sleepTurns).toBeGreaterThanOrEqual(2);
    expect(sleeper.sleepTurns).toBeLessThanOrEqual(5);
  });

  it('residual damage: poison 1/8, burn 1/16', () => {
    const poisoned = mon(['normal'], { status: 'psn' });
    poisoned.maxHp = 100;
    expect(residualDamage(poisoned)).toEqual({ psn: 12 }); // floor(100/8)=12
    const burned = mon(['normal'], { status: 'brn' });
    burned.maxHp = 100;
    expect(residualDamage(burned)).toEqual({ brn: 6 }); // floor(100/16)=6
  });

  it('paralysis halves speed for turn order', () => {
    const paralyzed = mon(['normal'], { status: 'par' });
    expect(effectiveSpeed(paralyzed)).toBe(50);
    expect(effectiveSpeed(mon())).toBe(100);
  });

  it('freeze: fire moves thaw, otherwise 20% check', () => {
    const frozen = mon(['normal'], { status: 'frz' });
    const fireMove = { type: 'Fire', basePower: 90 };
    const gate = checkStatusGate(frozen, maxRng, fireMove);
    expect(gate.canMove).toBe(true);
    expect(gate.thawed).toBe(true);
    expect(frozen.status).toBeNull();
  });
});

describe('move catalog integrity', () => {
  it('every cataloged move exists in the Gen III dataset with Gen III values', () => {
    for (const slug of catalogSlugs()) {
      const move = getMove(slug);
      expect(move, slug).toBeTruthy();
      expect(move.implemented).toBe(true);
      expect(move.type).toBeTruthy();
      expect(move.pp).toBeGreaterThan(0);
    }
  });

  it('Gen III PP overrides are honored (Vine Whip/Mega Drain = 10 PP)', () => {
    expect(getMove('vinewhip').pp).toBe(10);
    expect(getMove('megadrain').pp).toBe(10);
  });

  it('Flamethrower matches validated reference values', () => {
    const ft = getMove('flamethrower');
    expect(ft.type).toBe('Fire');
    expect(ft.basePower).toBe(95); // Gen III: 95 (modern: 90 — drift fix)
    expect(ft.accuracy).toBe(100);
    expect(ft.pp).toBe(15);
    expect(ft.category).toBe('Special');
  });

  it('the expanded catalog\'s effects match the Gen III dataset secondaries', () => {
    // Numeric values come from the validated dataset; these assertions guard
    // the hand-written effect descriptors (catalog never restates numbers).
    expect(getMove('fireblast')).toMatchObject({ type: 'Fire', basePower: 110, accuracy: 85, pp: 5 });
    expect(getMove('fireblast').effect).toMatchObject({ kind: 'damaging', status: 'brn', chance: 10 });

    expect(getMove('gigadrain')).toMatchObject({ type: 'Grass', basePower: 75 });
    expect(getMove('gigadrain').effect).toMatchObject({ kind: 'damaging', drain: 0.5 });

    expect(getMove('psychic')).toMatchObject({ type: 'Psychic', basePower: 90, category: 'Special' });
    expect(getMove('psychic').effect).toMatchObject({
      kind: 'damaging', boosts: { specialDefense: -1 }, chance: 10,
    });

    expect(getMove('shadowball')).toMatchObject({ type: 'Ghost', basePower: 80, category: 'Physical' });
    expect(getMove('shadowball').effect)
      .toMatchObject({ kind: 'damaging', boosts: { specialDefense: -1 }, chance: 20 });

    expect(getMove('irontail')).toMatchObject({ type: 'Steel', basePower: 100, accuracy: 75 });
    expect(getMove('irontail').effect).toMatchObject({
      kind: 'damaging', boosts: { defense: -1 }, chance: 30,
    });

    expect(getMove('sludgebomb')).toMatchObject({ type: 'Poison', basePower: 90, category: 'Physical' });
    expect(getMove('sludgebomb').effect).toMatchObject({ kind: 'damaging', status: 'psn', chance: 30 });
  });

  it('catalogs psybeam with its Gen III 10% confuse secondary', () => {
    // Serebii Gen III AttackDex / Theriodex / Pokémon Database: Psybeam
    // confuses the target 10% of the time, Gen III included. The engine's
    // 'confusion' effect kind is shared with the damaging branch.
    const move = getMove('psybeam');
    expect(move.implemented).toBe(true);
    expect(move.effect).toMatchObject({ kind: 'confusion', chance: 10 });

    expect(getMove('silverwind')).toMatchObject({ type: 'Bug', basePower: 60 });
    expect(getMove('silverwind').effect).toMatchObject({
      kind: 'damaging', chance: 10, target: 'self',
      boosts: { attack: 1, defense: 1, specialAttack: 1, specialDefense: 1, speed: 1 },
    });

    expect(getMove('icebeam')).toMatchObject({ type: 'Ice', basePower: 95, category: 'Special' });
    expect(getMove('icebeam').effect).toMatchObject({ kind: 'damaging', status: 'frz', chance: 10 });

    expect(getMove('twister')).toMatchObject({ type: 'Dragon', basePower: 40, accuracy: 100, pp: 20, category: 'Special' });
    expect(getMove('twister').effect).toMatchObject({ kind: 'damaging', flinch: 20 });
  });

  it('uncataloged moves are rejected, not approximated', () => {
    expect(getMove('thunderwave')).toBeNull(); // deferred, not implemented
    expect(getMove('roaroftime')).toBeNull();
  });
});