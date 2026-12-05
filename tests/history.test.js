/**
 * @vitest-environment happy-dom
 *
 * Challenge history & badge ledger (src/state/history.js): the stacked
 * badge counts (the ×55 Brock case), run recording order/cap, loss runs
 * without badges, and the device-record reset.
 */

import { describe, it, expect, beforeEach } from 'vitest';
import {
  recordRun,
  recordChallengeResult,
  listRuns,
  badgeCounts,
  badgeCountFor,
  resetHistory,
  HISTORY_CAP,
} from '../src/state/history.js';

beforeEach(() => {
  resetHistory();
});

describe('badge ledger', () => {
  it('stacks badges per gym — 55 Brock wins read ×55', () => {
    for (let i = 0; i < 55; i++) {
      recordRun({ gymId: 'pewter', outcome: 'won', badgeAwarded: true, team: [1] });
    }
    expect(badgeCountFor('pewter')).toBe(55);
    expect(badgeCounts()).toEqual({ pewter: 55 });
  });

  it('records a defeat without touching the ledger', () => {
    recordRun({ gymId: 'pewter', outcome: 'lost', badgeAwarded: false, team: [1] });
    expect(badgeCountFor('pewter')).toBe(0);
    expect(listRuns()).toHaveLength(1);
  });

  it('keeps per-gym ledgers independent', () => {
    recordRun({ gymId: 'pewter', outcome: 'won', badgeAwarded: true, team: [] });
    recordRun({ gymId: 'pewter', outcome: 'won', badgeAwarded: true, team: [] });
    recordRun({ gymId: 'cerulean', outcome: 'won', badgeAwarded: true, team: [] });
    expect(badgeCounts()).toEqual({ pewter: 2, cerulean: 1 });
  });
});

describe('run history', () => {
  it('is newest-first and capped at HISTORY_CAP', () => {
    let last = null;
    for (let i = 0; i < HISTORY_CAP + 10; i++) {
      last = recordRun({ gymId: 'pewter', outcome: 'lost', badgeAwarded: false, team: [] });
    }
    const runs = listRuns();
    expect(runs).toHaveLength(HISTORY_CAP);
    expect(runs[0].id).toBe(last.id); // the most recent recordRun leads
  });

  it('normalizes outcome and carries the team ids', () => {
    const run = recordRun({
      gymId: 'pewter',
      outcome: 'won',
      badgeAwarded: true,
      team: [1, 7, 25],
    });
    expect(run.outcome).toBe('won');
    expect(run.team).toEqual([1, 7, 25]);
    expect(run.endedAt).toBeTruthy();

    // Anything but an exact 'won' is treated as a loss — the ledger can
    // never be incremented by a malformed record.
    const junk = recordRun({ gymId: 'pewter', outcome: 'WON-ish', team: [] });
    expect(junk.outcome).toBe('lost');
  });
});

describe('recordChallengeResult', () => {
  it('maps a won challenge to a badged run', () => {
    const challenge = {
      gymId: 'pewter',
      phase: 'won',
      team: [{ speciesId: 1 }, { speciesId: 7 }, { speciesId: 25 }],
    };
    const run = recordChallengeResult(challenge);
    expect(run.outcome).toBe('won');
    expect(run.badgeAwarded).toBe(true);
    expect(run.team).toEqual([1, 7, 25]);
    expect(badgeCountFor('pewter')).toBe(1);
  });

  it('maps a lost challenge to an unbadged run', () => {
    recordChallengeResult({ gymId: 'pewter', phase: 'lost', team: [{ speciesId: 1 }] });
    expect(badgeCountFor('pewter')).toBe(0);
    expect(listRuns()[0].outcome).toBe('lost');
  });
  it('resetHistory wipes runs and ledger', () => {
    recordRun({ gymId: 'pewter', outcome: 'won', badgeAwarded: true, team: [] });
    resetHistory();
    expect(listRuns()).toHaveLength(0);
    expect(badgeCounts()).toEqual({});
  });
});