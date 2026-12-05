/**
 * Gym Challenge persistent-state tests (Phase 4.2, spec §2.4–§2.5).
 *
 * Verifies the persistence rules: HP/PP/status/faint persist between
 * encounters; temporary effects reset; fainted Pokémon stay unavailable;
 * the fixed item allotment depletes; the linear route advances trainer by
 * trainer and ends at the Gym Leader.
 */

import { describe, it, expect, beforeEach } from 'vitest';

import { registerAllGyms } from '../src/data/gyms/index.js';
import {
  getGymConfig,
  startChallenge,
  getChallenge,
  resetChallenge,
  getCurrentEncounter,
  getOpponents,
  recordEncounterResult,
  useItemOutsideBattle,
  reorderTeam,
  getInventory,
  onChallengeChange,
} from '../src/state/challenge.js';
import { Battle } from '../src/engine/battle.js';

beforeEach(() => {
  registerAllGyms();
  resetChallenge();
});

describe('gym registry', () => {
  it('registers the Pewter config', () => {
    expect(getGymConfig('pewter')).toBeTruthy();
    expect(getGymConfig('pewter').gym.specialty).toBe('Rock');
    expect(getGymConfig('nope')).toBeNull();
  });
});

describe('startChallenge', () => {
  it('builds exactly three combatants from the pool with preconfigured levels', () => {
    const ch = startChallenge('pewter', [1, 7, 25]);
    expect(ch.team).toHaveLength(3);
    for (const mon of ch.team) {
      expect(mon.maxHp).toBeGreaterThan(0);
      expect(mon.hp).toBe(mon.maxHp);
      expect(mon.fainted).toBe(false);
      expect(mon.moves.every((m) => m.pp === m.maxPp)).toBe(true);
    }
    // Preconfigured levels (spec §2.2): the pool sets Lv15.
    expect(ch.team[0].level).toBe(15);
  });

  it('rejects invalid selections loudly', () => {
    expect(() => startChallenge('pewter', [1, 7])).toThrow(/exactly three/i);
    expect(() => startChallenge('pewter', [1, 1, 7])).toThrow(/duplicate/i);
    expect(() => startChallenge('pewter', [1, 7, 999])).toThrow(/not in this gym/i);
    expect(() => startChallenge('kanto', [1, 7, 25])).toThrow(/unknown gym/i);
  });

  it('initializes the fixed item allotment from the gym config', () => {
    const ch = startChallenge('pewter', [1, 7, 25]);
    expect(ch.inventory.potion).toBe(2);
    expect(ch.inventory.fullheal).toBe(1);
  });

  it('lands directly on the first route encounter', () => {
    startChallenge('pewter', [1, 7, 25]);
    const enc = getCurrentEncounter();
    expect(enc.index).toBe(1);
    expect(enc.trainer.name).toBe('Youngster Milo');
    expect(getOpponents()).toHaveLength(2); // Rattata + Pidgey
  });
});

describe('encounter progression (linear route, fixed order)', () => {
  it('advances trainer by trainer through the whole route', () => {
    startChallenge('pewter', [1, 7, 25]);
    const names = [];
    for (let i = 0; i < 3; i++) {
      names.push(getCurrentEncounter().trainer.name);
      recordEncounterResult(true);
    }
    expect(names).toEqual(['Youngster Milo', 'Lass Dana', 'Brock']);
    expect(getChallenge().phase).toBe('won');
    expect(getCurrentEncounter()).toBeNull();
  });

  it('a defeat ends the challenge immediately', () => {
    startChallenge('pewter', [1, 7, 25]);
    recordEncounterResult(false);
    expect(getChallenge().phase).toBe('lost');
  });

  it('notifies subscribers on every state change', () => {
    let updates = 0;
    const off = onChallengeChange(() => updates++);
    startChallenge('pewter', [1, 7, 25]);
    recordEncounterResult(true);
    resetChallenge();
    off();
    const before = updates;
    resetChallenge();
    expect(updates).toBe(before); // unsubscribed
    expect(updates).toBeGreaterThanOrEqual(3);
  });
});

describe('persistence rules (spec §2.4)', () => {
  function damagedChallenge() {
    const ch = startChallenge('pewter', [1, 7, 25]);
    // Simulate battle wear: damage + PP loss + status + a faint + stat stages.
    const [a, b, c] = ch.team;
    a.hp = Math.max(1, a.hp - 20);
    a.moves[0].pp -= 3;
    a.status = 'psn';
    a.statStages.attack = 2;
    b.fainted = true;
    b.hp = 0;
    b.status = 'brn';
    c.confusionTurns = 4;
    return { ch, a, b, c };
  }

  it('HP, PP, statuses and faints persist into the next encounter', () => {
    const { ch, a, b } = damagedChallenge();
    recordEncounterResult(true); // advance to encounter 2

    const fresh = getChallenge();
    expect(fresh.team).toBe(ch.team); // same live combatants
    const monA = fresh.team.find((m) => m === a);
    expect(monA.hp).toBe(a.hp);
    expect(monA.moves[0].pp).toBe(a.moves[0].maxPp - 3);
    expect(monA.status).toBe('psn');
    const monB = fresh.team.find((m) => m === b);
    expect(monB.fainted).toBe(true);
    expect(monB.status).toBe('brn');
  });

  it('temporary effects (stat stages, confusion, flinch) reset between encounters', () => {
    damagedChallenge();
    recordEncounterResult(true);
    const fresh = getChallenge();
    for (const mon of fresh.team) {
      expect(Object.values(mon.statStages).every((s) => s === 0)).toBe(true);
      expect(mon.confusionTurns).toBe(0);
      expect(mon.flinched).toBeFalsy();
    }
  });

  it('opponents are rebuilt fresh each encounter (they do not persist)', () => {
    const { ch } = damagedChallenge();
    const firstOpponent = getOpponents()[0];
    recordEncounterResult(true);
    const secondOpponent = getOpponents()[0];
    expect(secondOpponent).not.toBe(firstOpponent);
    expect(secondOpponent.hp).toBe(secondOpponent.maxHp);
    expect(ch.team[0].hp).toBeLessThan(ch.team[0].maxHp);
  });

  it('fainted Pokémon remain unavailable for the rest of the challenge', () => {
    damagedChallenge();
    for (let i = 0; i < 3; i++) recordEncounterResult(true);
    const alive = getChallenge().team.filter((m) => !m.fainted);
    expect(alive).toHaveLength(2);
  });
});

describe('recovery items (spec §2.5)', () => {
  it('depletes the fixed allotment and refuses when out of stock', () => {
    startChallenge('pewter', [1, 7, 25]);
    expect(getInventory().potion).toBe(2);
    // Heal team member 0 twice (Bulbasaur is at full HP: heals 0, still consumed
    // — a wasted use, exactly like the mainline games).
    expect(useItemOutsideBattle('potion', 0).applied).toBe(true);
    expect(useItemOutsideBattle('potion', 0).applied).toBe(true);
    expect(getInventory().potion).toBe(0);
    expect(useItemOutsideBattle('potion', 0)).toEqual({ applied: false, reason: 'out-of-stock' });
    expect(() => useItemOutsideBattle('revive', 0)).toThrow(/not in this challenge's allotment/);
  });

  it('heals a damaged party member between encounters', () => {
    startChallenge('pewter', [1, 7, 25]);
    getChallenge().team[0].hp -= 15;
    const result = useItemOutsideBattle('potion', 0);
    expect(result.applied).toBe(true);
    expect(result.healed).toBe(15); // heals only the missing HP, capped at max
    expect(getChallenge().team[0].hp).toBe(getChallenge().team[0].maxHp);
    expect(getInventory().potion).toBe(1);
  });
});

describe('integration with the battle engine', () => {
  it('a real seeded battle can be fought against the current encounter and recorded', () => {
    startChallenge('pewter', [1, 7, 25]);
    const battle = new Battle({
      playerTeam: getChallenge().team,
      opponentTeam: getOpponents(),
      seed: 7,
    });
    // Player side AI-driven to a verdict.
    let snap = battle.snapshot();
    let guard = 0;
    while (!battle.over && guard++ < 200) {
      const pick = (team) => {
        const idx = team.moves.findIndex((m) => m.pp > 0);
        return { kind: 'move', index: Math.max(0, idx) };
      };
      snap = battle.takeTurn({
        player: pick(battle.activePlayer),
        opponent: pick(battle.activeOpponent),
      });
      if (battle.activePlayer.fainted && !battle.over) battle.switchAfterFaint('player');
      if (battle.activeOpponent.fainted && !battle.over) battle.switchAfterFaint('opponent');
    }
    expect(battle.over).toBe(true);

    // Live state flowed back into the challenge team (same objects).
    const ch = getChallenge();
    const tookDamage = ch.team.some((m) => m.hp < m.maxHp || m.fainted);
    expect(tookDamage || snap.winner === 'player').toBe(true);

    recordEncounterResult(snap.winner === 'player');
    if (snap.winner === 'player') {
      expect(getCurrentEncounter().index).toBe(2);
    } else {
      expect(getChallenge().phase).toBe('lost');
    }
  });
});
describe('party reordering (deployment order)', () => {
  it('reorders the party and emits to listeners', () => {
    startChallenge('pewter', [1, 7, 25]);
    let emits = 0;
    const off = onChallengeChange(() => emits++);

    const before = getChallenge().team.map((m) => m.speciesId);
    reorderTeam(0, 2);
    const after = getChallenge().team.map((m) => m.speciesId);

    expect(after).toEqual([before[1], before[2], before[0]]);
    expect(emits).toBe(1);
    off();
  });

  it('rejects out-of-range indices loudly (spec §4.2)', () => {
    startChallenge('pewter', [1, 7, 25]);
    expect(() => reorderTeam(0, 3)).toThrow(/out of range/);
    expect(() => reorderTeam(-1, 0)).toThrow(/out of range/);
    expect(() => reorderTeam(0.5, 1)).toThrow(/out of range/);
  });

  it('same-index reorder is a no-op', () => {
    startChallenge('pewter', [1, 7, 25]);
    const before = getChallenge().team.map((m) => m.speciesId);
    reorderTeam(1, 1);
    expect(getChallenge().team.map((m) => m.speciesId)).toEqual(before);
  });

  it('throws without an active challenge', () => {
    expect(() => reorderTeam(0, 1)).toThrow(/No active challenge/);
  });
});
