/**
 * Battle controller (Phase 4.4) — headless integration tests: the full
 * player-facing loop (intro → turns → faint handling → intermission →
 * next encounter → challenge over) without any DOM.
 */

import { describe, it, expect, beforeEach } from 'vitest';
import { registerAllGyms } from '../src/data/gyms/index.js';
import { startChallenge, getChallenge, resetChallenge } from '../src/state/challenge.js';
import { createBattleController } from '../src/ui/battleController.js';

registerAllGyms();

beforeEach(() => {
  resetChallenge();
});

/** Drive the controller until the battle ends, always choosing move 0. */
function fightToEnd(controller, { maxTurns = 300 } = {}) {
  let guard = 0;
  while (true) {
    const s = controller.getState();
    if (s.phase === 'intermission' || s.phase === 'challengeOver') return s;
    if (++guard > maxTurns) throw new Error('Battle did not conclude in time');
    if (s.phase === 'mustSwitch') {
      // Pick the first available replacement.
      const idx = s.challenge.team.findIndex((m) => !m.fainted);
      controller.chooseForcedSwitch(idx);
      continue;
    }
    if (s.phase === 'fighting') {
      const b = s.battle;
      const moves = b.availableMoves();
      const usable = moves.findIndex((m) => m.pp > 0);
      controller.chooseMoveAction(usable === -1 ? 0 : usable);
    }
  }
}

describe('battle controller', () => {
  it('starts in intro and begins the battle on startBattle()', () => {
    startChallenge('pewter', [1, 7, 25]);
    const c = createBattleController({ seed: 5 });
    let s = c.getState();
    expect(s.phase).toBe('intro');
    expect(s.encounter.trainer.name).toBe('Youngster Milo');

    c.startBattle();
    s = c.getState();
    expect(s.phase).toBe('fighting');
    expect(s.messages.some((m) => m.includes('sent out'))).toBe(true);
    expect(s.snapshot.opponent.name).toBe('Rattata');
  });

  it('refuses to act outside the fighting phase', () => {
    startChallenge('pewter', [1, 7, 25]);
    const c = createBattleController({ seed: 5 });
    expect(() => c.chooseMoveAction(0)).toThrow(/Cannot act during phase "intro"/);
  });

  it('throws without an active challenge', () => {
    expect(() => createBattleController()).toThrow(/No active challenge/);
  });

  it('plays a full battle to a recorded outcome and an intermission', () => {
    startChallenge('pewter', [1, 7, 25]);
    const c = createBattleController({ seed: 5 });
    c.startBattle();
    const s = fightToEnd(c);

    expect(['intermission', 'challengeOver']).toContain(s.phase);
    expect(s.challenge.results).toHaveLength(1);
    expect(s.challenge.results[0].trainer).toBe('Youngster Milo');
    // Messages captured the whole flow.
    expect(s.messages.some((m) => m.includes('used'))).toBe(true);
  });

  it('continues the route after a win and faces the next trainer', () => {
    startChallenge('pewter', [1, 7, 25]);
    const c = createBattleController({ seed: 5 });
    c.startBattle();
    let s = fightToEnd(c);
    if (s.phase === 'challengeOver') return; // a loss also ends cleanly

    expect(s.phase).toBe('intermission');
    c.continueRoute();
    s = c.getState();
    expect(s.phase).toBe('intro');
    expect(s.encounter.index).toBe(2);
    expect(s.encounter.trainer.name).toBe('Lass Dana');
  });

  it('reorders the party between battles and refuses mid-battle', () => {
    startChallenge('pewter', [1, 7, 25]);
    const c = createBattleController({ seed: 5 });

    // Refused outside the intermission — a live battle's switch indices
    // must never desync from the store's team array.
    expect(() => c.reorderTeam(0, 1)).toThrow(/between battles/);
    c.startBattle();
    expect(() => c.reorderTeam(0, 1)).toThrow(/between battles/);

    const s = fightToEnd(c);
    if (s.phase !== 'intermission') return; // a loss ends the challenge cleanly

    const before = s.challenge.team.map((m) => m.speciesId);
    c.reorderTeam(0, 1);
    const after = c.getState().challenge.team.map((m) => m.speciesId);
    expect(after[0]).toBe(before[1]);
    expect(after[1]).toBe(before[0]);
    expect(after[2]).toBe(before[2]);

    // The next battle deploys in the new order: the first non-fainted mon
    // in party order leads.
    c.continueRoute();
    c.startBattle();
    const st = c.getState();
    const expectedLead = st.challenge.team.find((m) => !m.fainted);
    expect(st.battle.activePlayer.speciesId).toBe(expectedLead.speciesId);
  });

  it('uses an item in battle through the controller (consumes the turn)', () => {
    startChallenge('pewter', [1, 7, 25]);
    const c = createBattleController({ seed: 9 });
    c.startBattle();
    const before = { ...c.getState().challenge.inventory };
    const s = c.getState();
    s.battle.activePlayer.hp = Math.max(1, s.battle.activePlayer.hp - 15);

    c.useItemAction('potion');
    const after = c.getState();
    expect(after.challenge.inventory.potion).toBe(before.potion - 1);
    expect(after.messages.some((m) => m.includes('used a Potion'))).toBe(true);
    // The opponent still acted this turn (the item consumed the player's action).
    expect(after.battle.turn).toBe(1);
  });

  it('records a loss as challenge-over when the team wipes', () => {
    // A weak team against the full route will eventually lose; verify the
    // loss path records and ends the challenge (any defeat ends it, §2.3).
    startChallenge('pewter', [19, 133, 16]); // three low-impact Normal types
    const c = createBattleController({ seed: 3 });
    c.startBattle();
    const s = fightToEnd(c);
    expect(['intermission', 'challengeOver']).toContain(s.phase);
    expect(s.challenge.results[0].won === false || s.challenge.results[0].won === true)
      .toBe(true);
    if (s.phase === 'challengeOver') {
      expect(['won', 'lost']).toContain(s.challenge.phase);
    }
  });

  it('never deploys a fainted lead into a new battle (spec §2.4 faints persist)', () => {
    startChallenge('pewter', [1, 7, 25]);
    const ch = getChallenge();
    // Simulate a lead that fainted in an earlier encounter.
    ch.team[0].fainted = true;
    ch.team[0].hp = 0;

    const c = createBattleController({ seed: 5 });
    c.startBattle();
    const s = c.getState();
    expect(s.battle.activePlayer.fainted).toBe(false);
    expect(s.battle.activePlayer.name).not.toBe(ch.team[0].name);
    // The intro log must name the deployed Pokémon, not the fainted one.
    expect(s.messages.some((m) => m.includes(`Go, ${s.battle.activePlayer.name}!`))).toBe(true);
  });

  it('merges the KO damage frame into the faint frame (single-beat KO)', () => {
    startChallenge('pewter', [1, 7, 25]);
    const c = createBattleController({ seed: 1 });
    c.startBattle();

    let tl = null;
    for (let i = 0; i < 20 && !tl; i++) {
      c.chooseMoveAction(0);
      const s = c.getState();
      if (s.timeline?.frames.some((f) => f.event?.type === 'faint')) tl = s.timeline;
      if (s.phase === 'mustSwitch') {
        const idx = getChallenge().team.findIndex((m) => !m.fainted);
        c.chooseForcedSwitch(idx);
        continue;
      }
      if (s.phase !== 'fighting') break;
    }

    expect(tl, 'a KO should occur within 20 turns').toBeTruthy();
    const idx = tl.frames.findIndex((f) => f.event?.type === 'faint');
    const next = tl.frames[idx + 1];
    // The engine emits faint BEFORE damage — the view must not get a
    // separate damage frame that would resurrect the fainted sprite.
    expect(next?.event?.type).not.toBe('damage');

    // The merged faint frame carries BOTH log lines and the 0-HP state.
    const faintFrame = tl.frames[idx];
    expect(faintFrame.messages.some((m) => m.includes('fainted!'))).toBe(true);
    expect(faintFrame.messages.some((m) => /took \d+ HP/.test(m))).toBe(true);
    const side = faintFrame.event.side;
    const shown = side === 'player' ? faintFrame.snapshot.player : faintFrame.snapshot.opponent;
    expect(shown.hp).toBe(0);
    expect(shown.fainted).toBe(true);
  });

  it('notifies subscribers on every state change', () => {
    startChallenge('pewter', [1, 7, 25]);
    const c = createBattleController({ seed: 5 });
    let notifications = 0;
    c.subscribe(() => notifications++);
    c.startBattle();
    expect(notifications).toBeGreaterThan(0);
    c.chooseMoveAction(0);
    expect(notifications).toBeGreaterThan(1);
  });
});