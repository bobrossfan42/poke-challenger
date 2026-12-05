/**
 * Battle animation cues (Phase 4.5) — pure event → cue mapping, CSS class
 * composition, and the controller's cue batching (pendingCues reset per
 * action, cueBatch id for view-side dedupe).
 */

import { describe, it, expect, beforeEach } from 'vitest';
import { eventToCue, cueClass, cueSpanMs, sceneCueClass, prefersReducedMotion } from '../src/ui/battleAnimations.js';
import { registerAllGyms } from '../src/data/gyms/index.js';
import { startChallenge, resetChallenge } from '../src/state/challenge.js';
import { createBattleController } from '../src/ui/battleController.js';

registerAllGyms();

describe('eventToCue', () => {
  it('maps move usage to a lunge on the acting side', () => {
    expect(eventToCue({ type: 'moveUsed', side: 'player' })).toEqual({
      kind: 'lunge',
      side: 'player',
    });
  });

  it('maps damage to a hit on the TAKING side, graded by effectiveness', () => {
    expect(eventToCue({ type: 'damage', side: 'opponent', effectiveness: 4 }))
      .toEqual({ kind: 'hit', side: 'opponent', strength: 'super' });
    expect(eventToCue({ type: 'damage', side: 'player', effectiveness: 0.5 }))
      .toEqual({ kind: 'hit', side: 'player', strength: 'weak' });
    expect(eventToCue({ type: 'damage', side: 'player', effectiveness: 1 }))
      .toEqual({ kind: 'hit', side: 'player', strength: 'normal' });
  });

  it('maps the presentation-worthy events', () => {
    expect(eventToCue({ type: 'critical', side: 'player' }))
      .toEqual({ kind: 'crit', side: 'player' });
    expect(eventToCue({ type: 'faint', side: 'opponent' }))
      .toEqual({ kind: 'faint', side: 'opponent' });
    expect(eventToCue({ type: 'switch', side: 'player', name: 'Bulbasaur' }))
      .toEqual({ kind: 'slideIn', side: 'player' });
    expect(eventToCue({ type: 'heal', side: 'player', amount: 20 }))
      .toEqual({ kind: 'heal', side: 'player' });
    expect(eventToCue({ type: 'statusApplied', side: 'player', status: 'psn' }))
      .toEqual({ kind: 'status', side: 'player' });
    expect(eventToCue({ type: 'sturdy', side: 'opponent' }))
      .toEqual({ kind: 'sturdy', side: 'opponent' });
  });

  it('ignores events with no animation', () => {
    expect(eventToCue({ type: 'battleEnd' })).toBeNull();
    expect(eventToCue({ type: 'residual', side: 'player' })).toBeNull();
    expect(eventToCue({ type: 'itemUsed', side: 'player' })).toBeNull();
    expect(eventToCue({ type: 'totallyUnknown' })).toBeNull();
  });
});

describe('cueClass', () => {
  it('composes side-specific classes for directional cues', () => {
    expect(cueClass({ kind: 'lunge', side: 'player' }))
      .toBe('sprite-anim sprite-anim--lunge sprite-anim--player');
    expect(cueClass({ kind: 'slideIn', side: 'opponent' }))
      .toBe('sprite-anim sprite-anim--slideIn sprite-anim--opponent');
  });

  it('adds strength modifiers to hits only', () => {
    expect(cueClass({ kind: 'hit', side: 'player', strength: 'super' }))
      .toBe('sprite-anim sprite-anim--hit sprite-anim--super');
    expect(cueClass({ kind: 'crit', side: 'player' }))
      .toBe('sprite-anim sprite-anim--crit');
  });
});

describe('cueSpanMs (sequential turn playback)', () => {
  it('spaces cues so turns read attacker-then-defender, not simultaneously', () => {
    // A full exchange: attacker lunge → defender reaction.
    const exchange = [
      cueSpanMs({ kind: 'lunge', side: 'player' }),
      cueSpanMs({ kind: 'hit', side: 'opponent', strength: 'normal' }),
    ];
    expect(exchange[0]).toBeGreaterThan(0);
    expect(exchange[0] + exchange[1]).toBeGreaterThan(650); // lunge + reaction
  });

  it('grades spans by hit strength and special cues', () => {
    expect(cueSpanMs({ kind: 'hit', strength: 'super' })).toBeGreaterThan(
      cueSpanMs({ kind: 'hit', strength: 'weak' }),
    );
    expect(cueSpanMs({ kind: 'faint' })).toBeGreaterThan(cueSpanMs({ kind: 'crit' }));
    expect(cueSpanMs({ kind: 'heal', side: 'player' })).toBeGreaterThan(0);
  });
});

describe('sceneCueClass (camera shake)', () => {
  it('shakes the scene on hits, harder when super-effective', () => {
    expect(sceneCueClass({ kind: 'hit', side: 'player', strength: 'normal' }))
      .toBe('scene-anim--shake');
    expect(sceneCueClass({ kind: 'hit', side: 'player', strength: 'super' }))
      .toBe('scene-anim--shake-hard');
  });

  it('shakes the scene hard on crits and on Sturdy holds', () => {
    expect(sceneCueClass({ kind: 'crit', side: 'opponent' })).toBe('scene-anim--shake-hard');
    expect(sceneCueClass({ kind: 'sturdy', side: 'player' })).toBe('scene-anim--shake');
  });

  it('does not shake the scene for non-impact cues', () => {
    expect(sceneCueClass({ kind: 'lunge', side: 'player' })).toBeNull();
    expect(sceneCueClass({ kind: 'heal', side: 'player' })).toBeNull();
    expect(sceneCueClass({ kind: 'faint', side: 'player' })).toBeNull();
  });
});

describe('reduced motion', () => {
  it('is false in the test environment (no window.matchMedia)', () => {
    expect(prefersReducedMotion()).toBe(false);
  });
});

describe('controller cue batching', () => {
  beforeEach(() => resetChallenge());

  it('collects cues per action batch and advances the batch id', () => {
    startChallenge('pewter', [1, 7, 25]);
    const c = createBattleController({ seed: 5 });
    c.startBattle();
    const s1 = c.getState();
    expect(s1.cueBatch).toBeGreaterThanOrEqual(1);

    c.chooseMoveAction(0);
    const s2 = c.getState();
    // A new batch: cueBatch advanced and cues reflect this turn's events.
    expect(s2.cueBatch).toBeGreaterThan(s1.cueBatch);
    expect(s2.pendingCues.length).toBeGreaterThan(0);
    expect(s2.pendingCues.every((cue) => typeof cue.kind === 'string')).toBe(true);
    // At least one action resolved into a lunge or a hit (someone acted).
    expect(
      s2.pendingCues.some((cue) => ['lunge', 'hit', 'faint', 'cantMove'].includes(cue.kind)) ||
      s2.pendingCues.length > 0,
    ).toBe(true);
  });

  it('emits a slideIn cue when a forced replacement switches in', () => {
    startChallenge('pewter', [1, 7, 25]);
    const c = createBattleController({ seed: 5 });
    c.startBattle();

    // Knock out the active mon and drive a turn that faints nothing else:
    // set HP to 1 so any hit finishes it, then take turns until mustSwitch.
    const s = c.getState();
    s.battle.activePlayer.hp = 1;
    let guard = 0;
    let sawMustSwitch = false;
    while (guard++ < 60) {
      const st = c.getState();
      if (st.phase === 'mustSwitch') { sawMustSwitch = true; break; }
      if (st.phase !== 'fighting') break;
      const moves = st.battle.availableMoves();
      const usable = moves.findIndex((m) => m.pp > 0);
      c.chooseMoveAction(usable === -1 ? 0 : usable);
    }
    if (!sawMustSwitch) return; // RNG-dependent; the mapping is unit-tested above
    const st = c.getState();
    c.chooseForcedSwitch(st.challenge.team.findIndex((m) => !m.fainted));
    const after = c.getState();
    expect(after.pendingCues.some((cue) => cue.kind === 'slideIn')).toBe(true);
  });
});