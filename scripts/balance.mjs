/**
 * balance.mjs — seeded battle-balance harness (Phase 4.6, spec §13).
 *
 * Replays the Pewter route headlessly: for every encounter, runs the battle
 * engine (AI vs AI, both sides deterministic rule-based) across many seeds
 * and reports win rate + average turns for a set of reference teams. The
 * §13 difficulty curve must hold:
 *
 *   Trainers 1–2  relatively forgiving      (high win rate)
 *   Gym Leader    primary difficulty spike  (lowest win rate)
 *
 * "A well-selected team with appropriate type advantages should be capable
 * of clearing the trainer encounters without excessive difficulty" — the
 * `wellPicked` reference team (Grass/Water/Electric vs Rock) must clear
 * every trainer encounter comfortably.
 *
 * Usage:
 *   node scripts/balance.mjs            # default: 200 seeds per matchup
 *   node scripts/balance.mjs --seeds 500
 *   node scripts/balance.mjs --json     # machine-readable output
 */

import { readFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..');

// The engine is plain ESM with JSON import attributes — Node 24 supports
// `with { type: 'json' }` natively, so we import directly.
const { simulateBattle, createCombatant } = await import(
  new URL('../src/engine/battle.js', import.meta.url).href
);
const pewter = JSON.parse(
  readFileSync(resolve(ROOT, 'src/data/gyms/pewter-gym.json'), 'utf8'),
);

/* -------------------- CLI -------------------- */

const args = process.argv.slice(2);
const seedsIdx = args.indexOf('--seeds');
const SEEDS = seedsIdx !== -1 ? Number(args[seedsIdx + 1]) : 200;
const AS_JSON = args.includes('--json');

/* -------------------- reference teams -------------------- */

/**
 * §13's "well-selected team with appropriate type advantages": Grass,
 * Water and Electric all crush Rock. Mirrors the top of the player pool.
 */
const TEAMS = {
  wellPicked: [
    { speciesId: 1, level: 15, moves: ['vinewhip', 'sleeppowder', 'tackle', 'growl'] },
    { speciesId: 7, level: 15, moves: ['watergun', 'bubble', 'tackle', 'tailwhip'] },
    { speciesId: 25, level: 15, moves: ['thundershock', 'growl', 'tailwhip'] },
  ],
  /** A deliberately weak team (all-Normal) — the tuning floor. */
  weakNormals: [
    { speciesId: 19, level: 15, moves: ['tackle', 'tailwhip'] },
    { speciesId: 133, level: 15, moves: ['tackle', 'tailwhip'] },
    { speciesId: 16, level: 15, moves: ['gust', 'tackle'] },
  ],
  /**
   * The expanded pool's strong picks: Ice/Water + Ghost/Poison + Fire —
   * a cross-type check that the newer options clear the route without
   * trivializing it (spec §13).
   */
  strongPicks: [
    { speciesId: 131, level: 15, moves: ['watergun', 'bodyslam', 'surf', 'icebeam'] },
    { speciesId: 94, level: 15, moves: ['lick', 'shadowball', 'sludgebomb'] },
    { speciesId: 59, level: 15, moves: ['ember', 'bite', 'flamethrower', 'fireblast'] },
  ],
};

/* -------------------- simulation -------------------- */

function buildTeam(configs, side) {
  return configs.map((cfg) => createCombatant({ ...cfg, side }));
}

function runMatchup(encounter, teamConfigs, seeds) {
  let wins = 0;
  let turns = 0;
  for (let seed = 1; seed <= seeds; seed++) {
    const playerTeam = buildTeam(teamConfigs, 'player');
    const opponentTeam = encounter.team.map((mon) =>
      createCombatant({ ...mon, side: 'opponent' }),
    );
    const result = simulateBattle({ playerTeam, opponentTeam, seed, maxTurns: 300 });
    if (result.winner === 'player') {
      wins++;
      turns += result.turns;
    }
  }
  return {
    winRate: wins / seeds,
    avgTurnsOnWin: wins > 0 ? turns / wins : null,
    wins,
    seeds,
  };
}

/* -------------------- report -------------------- */

const report = {
  generatedAt: new Date().toISOString(),
  seeds: SEEDS,
  gym: pewter.gym.name,
  curve: [
    { label: 'Trainers 1–2', expectation: 'forgiving' },
    { label: 'Gym Leader', expectation: 'primary spike' },
  ],
  matchups: [],
};

for (const encounter of pewter.encounters) {
  const row = {
    encounter: encounter.index,
    kind: encounter.kind,
    trainer: encounter.trainer.name,
  };
  for (const [teamName, teamConfigs] of Object.entries(TEAMS)) {
    row[teamName] = runMatchup(encounter, teamConfigs, SEEDS);
  }
  report.matchups.push(row);
}

if (AS_JSON) {
  console.log(JSON.stringify(report, null, 2));
} else {
  console.log(`Balance report — ${report.gym} — ${SEEDS} seeds per matchup\n`);
  const header = ['Enc', 'Kind', 'Trainer', ...Object.keys(TEAMS).flatMap((t) => [`${t} win%`, `${t} turns`])];
  console.log(header.join(' | '));
  console.log('-'.repeat(header.join(' | ').length));
  for (const m of report.matchups) {
    const cells = [m.encounter, m.kind, m.trainer];
    for (const teamName of Object.keys(TEAMS)) {
      const r = m[teamName];
      cells.push(`${(r.winRate * 100).toFixed(0)}%`);
      cells.push(r.avgTurnsOnWin === null ? '—' : r.avgTurnsOnWin.toFixed(1));
    }
    console.log(cells.join(' | '));
  }
  console.log(
    '\n§13 target: wellPicked win rate should stay high at trainers 1–2 and ' +
      'decline toward the Leader; the Leader is the spike.',
  );
}