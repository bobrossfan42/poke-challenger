/**
 * Balance regression tests (Phase 4.6, spec §13): repeatable, seeded
 * verification that the Pewter route holds its difficulty curve.
 *
 * These are deliberately small-seed smoke assertions (not statistical
 * precision) — the full report lives in `npm run balance`. They fail loudly
 * if a data edit breaks the curve:
 *
 * - A well-selected type-advantaged team clears both trainer encounters
 *   comfortably and remains strong at the Leader.
 * - The Leader is a genuine spike for a poorly-matched team.
 */

import { describe, it, expect } from 'vitest';
import { simulateBattle, createCombatant } from '../src/engine/index.js';
import pewter from '../src/data/gyms/pewter-gym.json' with { type: 'json' };

const SEEDS = 40;

const WELL_PICKED = [
  { speciesId: 1, level: 15, moves: ['vinewhip', 'sleeppowder', 'tackle', 'growl'] },
  { speciesId: 7, level: 15, moves: ['watergun', 'bubble', 'tackle', 'tailwhip'] },
  { speciesId: 25, level: 15, moves: ['thundershock', 'growl', 'tailwhip'] },
];

const WEAK_NORMALS = [
  { speciesId: 19, level: 15, moves: ['tackle', 'tailwhip'] },
  { speciesId: 133, level: 15, moves: ['tackle', 'tailwhip'] },
  { speciesId: 16, level: 15, moves: ['gust', 'tackle'] },
];

/** The expanded pool's strong picks: Ice/Water + Ghost/Poison + Fire. */
const STRONG_PICKS = [
  { speciesId: 131, level: 15, moves: ['watergun', 'bodyslam', 'surf', 'icebeam'] },
  { speciesId: 94, level: 15, moves: ['lick', 'shadowball', 'sludgebomb'] },
  { speciesId: 59, level: 15, moves: ['ember', 'bite', 'flamethrower', 'fireblast'] },
];

function winRate(encounter, teamConfigs) {
  let wins = 0;
  for (let seed = 1; seed <= SEEDS; seed++) {
    const playerTeam = teamConfigs.map((cfg) => createCombatant({ ...cfg, side: 'player' }));
    const opponentTeam = encounter.team.map((mon) =>
      createCombatant({ ...mon, side: 'opponent' }),
    );
    const result = simulateBattle({ playerTeam, opponentTeam, seed, maxTurns: 300 });
    if (result.winner === 'player') wins++;
  }
  return wins / SEEDS;
}

const byIndex = (i) => {
  const enc = pewter.encounters.find((e) => e.index === i);
  if (!enc) throw new Error(`Encounter ${i} missing from gym config`);
  return enc;
};

describe('Pewter difficulty curve (spec §13)', () => {
  it('trainers 1–2 are forgiving for a well-selected team', () => {
    for (const i of [1, 2]) {
      expect(winRate(byIndex(i), WELL_PICKED), `trainer ${i}`).toBeGreaterThanOrEqual(0.8);
    }
  });

  it('the Gym Leader remains clearable with type advantages', () => {
    expect(winRate(byIndex(3), WELL_PICKED)).toBeGreaterThanOrEqual(0.5);
  });

  it('the Gym Leader is a spike for a poorly-matched team', () => {
    const leaderRate = winRate(byIndex(3), WEAK_NORMALS);
    expect(leaderRate).toBeLessThanOrEqual(0.25);
  });

  it('the expanded pool\'s strong picks remain a viable path', () => {
    // Strong newer options (Lapras/Gengar/Arcanine) must clear the trainers
    // comfortably and stay competitive at the Leader — the pool's growth
    // must not break the curve (spec §13).
    for (const i of [1, 2]) {
      expect(winRate(byIndex(i), STRONG_PICKS), `trainer ${i}`).toBeGreaterThanOrEqual(0.8);
    }
    expect(winRate(byIndex(3), STRONG_PICKS)).toBeGreaterThanOrEqual(0.5);
  });
});