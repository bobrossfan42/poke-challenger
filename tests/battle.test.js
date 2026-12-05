/**
 * Battle simulation tests (Phase 3, handoff §9.2).
 *
 * Headless full-battle tests driven by simulateBattle()/Battle with fixed
 * seeds — fully deterministic per spec §4.3 ("injectable randomness for
 * reproducible automated tests"). No DOM, no network.
 */

import { describe, it, expect } from 'vitest';
import { createCombatant, Battle, simulateBattle } from '../src/engine/battle.js';
import { effectiveSpeed } from '../src/engine/index.js';
import { getMove } from '../src/engine/moveCatalog.js';

/* Preconfigured teams (spec §2.2 style): fixed levels, moves, no IV/EV input. */

const PLAYER_TEAM = [
  { speciesId: 6, level: 30, moves: ['flamethrower', 'slash', 'tackle', 'growl'] }, // Charizard
  { speciesId: 9, level: 30, moves: ['surf', 'bubble', 'tackle', 'tailwhip'] }, // Blastoise
  { speciesId: 25, level: 30, moves: ['thunder', 'thundershock', 'growl', 'tackle'] }, // Pikachu
];

const WEAK_OPPONENT_TEAM = [
  { speciesId: 10, level: 20, moves: ['tackle', 'growl'] }, // Caterpie
  { speciesId: 4, level: 20, moves: ['ember', 'tackle', 'growl'] }, // Charmander
  { speciesId: 1, level: 20, moves: ['vinewhip', 'tackle', 'growl'] }, // Bulbasaur
];

const EVEN_TEAM = [
  { speciesId: 4, level: 25, moves: ['ember', 'tackle', 'growl'] },
  { speciesId: 7, level: 25, moves: ['watergun', 'bubble', 'tackle'] },
  { speciesId: 25, level: 25, moves: ['thundershock', 'growl', 'tackle'] },
];

describe('simulateBattle (headless, seeded)', () => {
  it('runs a full battle to a verdict without exceptions', () => {
    const result = simulateBattle({
      playerTeam: PLAYER_TEAM,
      opponentTeam: WEAK_OPPONENT_TEAM,
      seed: 42,
    });
    expect(result.over).toBe(true);
    expect(['player', 'opponent']).toContain(result.winner);
    expect(result.turns).toBeGreaterThan(0);
    expect(result.turns).toBeLessThanOrEqual(200);
    expect(result.events).toHaveLength(result.turns);
    expect(result.final).toBeTruthy();
  });

  it('is deterministic: same seed → identical winner, turn count and final state', () => {
    const a = simulateBattle({ playerTeam: PLAYER_TEAM, opponentTeam: EVEN_TEAM, seed: 7 });
    const b = simulateBattle({ playerTeam: PLAYER_TEAM, opponentTeam: EVEN_TEAM, seed: 7 });
    expect(a.winner).toBe(b.winner);
    expect(a.turns).toBe(b.turns);
    expect(a.final).toEqual(b.final);
  });

  it('detects victory and emits battleEnd (lopsided matchup)', () => {
    const events = [];
    const result = simulateBattle({
      playerTeam: PLAYER_TEAM,
      opponentTeam: WEAK_OPPONENT_TEAM,
      seed: 99,
      onEvent: (e) => events.push(e),
    });
    expect(result.over).toBe(true);
    expect(result.winner).toBe('player');
    const end = events.find((e) => e.type === 'battleEnd');
    expect(end).toBeTruthy();
    expect(end.winner).toBe('player');
  });

  it('never throws across a spread of seeds', () => {
    for (let seed = 1; seed <= 12; seed++) {
      const result = simulateBattle({
        playerTeam: PLAYER_TEAM,
        opponentTeam: WEAK_OPPONENT_TEAM,
        seed,
        maxTurns: 120,
      });
      expect(result.over || result.turns).toBeTruthy();
      if (result.over) expect(['player', 'opponent']).toContain(result.winner);
    }
  });
});

describe('fainting and forced switches', () => {
  it('faint emits an event and switchAfterFaint sends out the next Pokémon', () => {
    const events = [];
    const battle = new Battle({
      playerTeam: [{ speciesId: 6, level: 30, moves: ['flamethrower', 'slash', 'tackle', 'growl'] }],
      opponentTeam: [
        { speciesId: 4, level: 25, moves: ['ember', 'tackle', 'growl'] },
        { speciesId: 7, level: 25, moves: ['watergun', 'tackle'] },
      ],
      seed: 3,
      onEvent: (e) => events.push(e),
    });

    // Weaken the opponent's active to guarantee a KO on the first hit.
    battle.activeOpponent.hp = 1;
    battle.takeTurn({
      player: { kind: 'move', index: 0 }, // Flamethrower (100% accuracy)
      opponent: { kind: 'move', index: 1 },
    });

    expect(battle.activeOpponent.fainted).toBe(true);
    expect(events.some((e) => e.type === 'faint')).toBe(true);

    const faintedName = battle.activeOpponent.name;
    const switched = battle.switchAfterFaint('opponent');
    expect(switched).toBe(true);
    expect(battle.activeOpponent.name).not.toBe(faintedName);
    expect(battle.activeOpponent.fainted).toBe(false);
  });

  it('cannot switch to a fainted Pokémon', () => {
    const battle = new Battle({
      playerTeam: [{ speciesId: 25, level: 30, moves: ['thunder', 'growl', 'tackle'] }],
      opponentTeam: [
        { speciesId: 10, level: 20, moves: ['tackle'] },
        { speciesId: 4, level: 20, moves: ['ember'] },
      ],
      seed: 5,
    });
    battle.opponentTeam[0].fainted = true;
    expect(() => battle.switchAfterFaint('opponent', 0)).toThrow(/fainted/i);
  });

  it('resets stat stages and confusion when a Pokémon switches in', () => {
    const battle = new Battle({
      playerTeam: [
        { speciesId: 25, level: 30, moves: ['thunder', 'tackle'] },
        { speciesId: 9, level: 30, moves: ['surf', 'tackle'] },
      ],
      opponentTeam: [{ speciesId: 4, level: 25, moves: ['ember', 'tackle'] }],
      seed: 5,
    });
    const incoming = battle.playerTeam[1];
    incoming.statStages.attack = 3;
    incoming.confusionTurns = 4;

    battle.takeTurn({
      player: { kind: 'switch', index: 1 },
      opponent: { kind: 'move', index: 1 },
    });

    expect(battle.activePlayer.name).toBe(incoming.name);
    expect(battle.activePlayer.statStages.attack).toBe(0);
    expect(battle.activePlayer.confusionTurns).toBe(0);
  });
});

describe('Struggle (all PP exhausted)', () => {
  it('forces Struggle and applies recoil when every PP is gone', () => {
    const events = [];
    const battle = new Battle({
      playerTeam: [{ speciesId: 25, level: 30, moves: ['thunder', 'thundershock', 'growl', 'tackle'] }],
      opponentTeam: [{ speciesId: 10, level: 20, moves: ['tackle', 'growl'] }],
      seed: 11,
      onEvent: (e) => events.push(e),
    });

    // Exhaust every PP slot.
    for (const slot of battle.activePlayer.moves) slot.pp = 0;
    const hpBefore = battle.activePlayer.hp;

    const snap = battle.takeTurn({
      player: { kind: 'move', index: 0 },
      opponent: { kind: 'move', index: 0 },
    });

    const used = events.find((e) => e.type === 'moveUsed' && e.side === 'player');
    expect(used).toBeTruthy();
    expect(used.move).toBe('struggle');
    // Struggle recoil is 25% of damage dealt (Gen III).
    expect(battle.activePlayer.hp).toBeLessThan(hpBefore);
    expect(events.some((e) => e.type === 'recoil' && e.side === 'player')).toBe(true);
    expect(snap.player.hp).toBe(battle.activePlayer.hp);
  });
});

describe('status conditions through Battle', () => {
  it('reports type-immune status attempts instead of silently applying them', () => {
    // Flamethrower has a 10% burn chance; scan fixed seeds until the effect
    // layer actually attempts the status on a Fire-type target (Fire cannot
    // be burned in any generation). Deterministic per seed.
    let found = false;
    for (let seed = 1; seed <= 300 && !found; seed++) {
      const events = [];
      const battle = new Battle({
        playerTeam: [{ speciesId: 6, level: 30, moves: ['flamethrower', 'tackle'] }],
        opponentTeam: [{ speciesId: 4, level: 30, moves: ['ember', 'tackle'] }], // Charmander: Fire
        seed,
        onEvent: (e) => events.push(e),
      });
      // Drive the effect layer directly (bypasses accuracy/PP randomness of a
      // full turn): Flamethrower vs Fire type → must be a loud type-immune fail.
      battle.executeMoveEffect(getMove('flamethrower'), battle.activePlayer, battle.activeOpponent);
      for (const e of events) {
        if (e.type === 'statusFailed' && e.status === 'brn') {
          expect(e.reason).toBe('type-immune');
          found = true;
          break;
        }
      }
    }
    expect(found).toBe(true);
  });

  it('applies residual poison damage at end of turn', () => {
    const events = [];
    const battle = new Battle({
      playerTeam: [{ speciesId: 25, level: 30, moves: ['growl', 'tackle'] }],
      opponentTeam: [{ speciesId: 143, level: 30, moves: ['tackle', 'growl'] }], // Snorlax: bulky, survives the turn
      seed: 13,
      onEvent: (e) => events.push(e),
    });
    battle.activeOpponent.status = 'psn';

    const hpBefore = battle.activeOpponent.hp;
    battle.takeTurn({
      player: { kind: 'move', index: 0 },
      opponent: { kind: 'move', index: 1 },
    });

    const residual = events.find((e) => e.type === 'residual' && e.kind === 'psn');
    expect(residual).toBeTruthy();
    expect(residual.amount).toBe(Math.max(1, Math.floor(battle.activeOpponent.maxHp / 8)));
    expect(battle.activeOpponent.hp).toBeLessThanOrEqual(hpBefore - residual.amount);
  });
});

describe('combatant construction guards', () => {
  it('rejects unimplemented moves loudly (never approximated)', () => {
    expect(
      () => createCombatant({ speciesId: 25, level: 30, moves: ['thunderwave'] }),
    ).toThrow(/not implemented/i);
  });

  it('rejects unknown species loudly', () => {
    expect(() => createCombatant({ speciesId: 999, level: 30, moves: ['tackle'] })).toThrow(/unknown species/i);
  });

  it('caps teams at four moves', () => {
    expect(
      () => createCombatant({ speciesId: 25, level: 30, moves: ['tackle', 'growl', 'thunder', 'thundershock', 'surf'] }),
    ).toThrow(/at most 4 moves/i);
  });
});
describe('snapshot party indicators', () => {
  it('exposes the opponent party (name + faint state) for UI pokeball pips', () => {
    const player = createCombatant({
      speciesId: 25, nickname: 'Pikachu', level: 20, side: 'player', moves: ['thunder'],
    });
    const oppA = createCombatant({
      speciesId: 74, nickname: 'Geodude', level: 12, side: 'opponent', moves: ['tackle'],
    });
    const oppB = createCombatant({
      speciesId: 41, nickname: 'Zubat', level: 12, side: 'opponent', moves: ['tackle'],
    });
    const battle = new Battle({ playerTeam: [player], opponentTeam: [oppA, oppB], seed: 3 });

    expect(battle.snapshot().opponentParty).toEqual([
      { name: 'Geodude', fainted: false },
      { name: 'Zubat', fainted: false },
    ]);

    oppA.hp = 0;
    oppA.fainted = true;
    const snap = battle.snapshot();
    expect(snap.opponentParty[0].fainted).toBe(true);
    expect(snap.opponentParty[1].fainted).toBe(false);
    expect(snap.opponentTeamAlive).toBe(1);
  });
});

describe('Gen III move fidelity (Metal Claw / Bubble / Scratch)', () => {
  /**
   * RNG stub that forces one specific chance roll (a 10% secondary, e.g.
   * Metal Claw's Attack boost or Bubble's Speed drop) while delegating
   * everything else to the seeded RNG — deterministic without touching
   * unrelated rolls.
   */
  function forcingSecondaryRng(real, numerator = 10) {
    return {
      next: () => real.next(),
      int: (max) => real.int(max),
      range: (min, max) => real.range(min, max),
      chance: (n, d = 100) => (n === numerator && d === 100 ? true : real.chance(n, d)),
      shuffle: (array) => real.shuffle(array),
    };
  }

  it('catalogs Scratch and Metal Claw with Gen III values', () => {
    const scratch = getMove('scratch');
    expect(scratch).toMatchObject({ type: 'Normal', basePower: 40, accuracy: 100, pp: 35 });
    const metalclaw = getMove('metalclaw');
    expect(metalclaw).toMatchObject({ type: 'Steel', basePower: 50, accuracy: 95, pp: 35 });
    expect(metalclaw.effect).toMatchObject({
      kind: 'damaging',
      boosts: { attack: 1 },
      chance: 10,
      target: 'self',
    });
    // A level-15 Charmander carries its full FRLG moveset (Scratch/Growl @1,
    // Ember @7, Metal Claw @13 — all verified against the FRLG tables) and
    // builds cleanly.
    const c = createCombatant({
      speciesId: 4,
      level: 15,
      moves: ['scratch', 'growl', 'ember', 'metalclaw'],
    });
    expect(c.moves).toHaveLength(4);
  });

  it("Metal Claw's Attack boost lands on the USER, never the target", () => {
    const events = [];
    const battle = new Battle({
      playerTeam: [{ speciesId: 4, level: 20, moves: ['metalclaw', 'scratch'] }],
      opponentTeam: [{ speciesId: 10, level: 20, moves: ['tackle', 'growl'] }],
      seed: 7,
      onEvent: (e) => events.push(e),
    });
    battle.rng = forcingSecondaryRng(battle.rng);

    battle.takeTurn({
      player: { kind: 'move', index: 0 }, // Metal Claw — 10% proc forced
      opponent: { kind: 'move', index: 0 }, // Tackle — no stat interaction
    });

    const boosts = events.filter(
      (e) => e.type === 'statChange' && e.stat === 'attack' && e.stages > 0,
    );
    expect(boosts, 'the forced 10% roll must fire the boost').toHaveLength(1);
    expect(boosts[0].side).toBe('player'); // the USER's side…
    expect(boosts[0].name).toBe(battle.activePlayer.name);
    expect(battle.activePlayer.statStages.attack).toBe(1);
    expect(battle.activeOpponent.statStages.attack).toBe(0); // …foe untouched
  });

  it("Bubble's Speed drop really lowers the foe's turn-order speed", () => {
    const events = [];
    const battle = new Battle({
      playerTeam: [{ speciesId: 7, level: 25, moves: ['bubble', 'tackle'] }],
      opponentTeam: [{ speciesId: 16, level: 25, moves: ['gust', 'tackle'] }],
      seed: 5,
      onEvent: (e) => events.push(e),
    });
    battle.rng = forcingSecondaryRng(battle.rng);
    const before = effectiveSpeed(battle.activeOpponent);

    battle.takeTurn({
      player: { kind: 'move', index: 0 }, // Bubble — 10% Speed drop forced
      opponent: { kind: 'move', index: 1 }, // Tackle
    });

    expect(battle.activeOpponent.statStages.speed).toBe(-1);
    expect(effectiveSpeed(battle.activeOpponent)).toBeLessThan(before);
    // …and the drop is logged like any other stat change.
    expect(
      events.some((e) => e.type === 'statChange' && e.stat === 'speed' && e.stages < 0),
    ).toBe(true);
  });

  it('speed stat stages feed turn-order speed (with paralysis)', () => {
    const pidgey = createCombatant({ speciesId: 16, level: 25, moves: ['gust'] });
    const base = effectiveSpeed(pidgey);
    pidgey.statStages.speed = -1;
    expect(effectiveSpeed(pidgey)).toBe(Math.floor((base * 2) / 3));
    pidgey.statStages.speed = 2;
    expect(effectiveSpeed(pidgey)).toBe(base * 2);
    pidgey.statStages.speed = 0;
    pidgey.status = 'par';
    expect(effectiveSpeed(pidgey)).toBe(Math.floor((base * 50) / 100));
  });
});
