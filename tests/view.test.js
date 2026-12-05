/**
 * @vitest-environment happy-dom
 *
 * Battle Arena VIEW tests (Phase 4 regression): drive the actual DOM the
 * way a player does — click "Begin Battle", click move buttons, click
 * Switch/Bag — and assert the UI keeps responding. These exist because the
 * headless controller tests cannot catch view-layer stalls.
 */

import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import { registerAllGyms } from '../src/data/gyms/index.js';
import { resetChallenge, startChallenge } from '../src/state/challenge.js';
import { renderBattleArena } from '../src/ui/views/battleArena.js';

registerAllGyms();

/** Click the first enabled move button and return whether one was found. */
function clickFirstMoveButton() {
  const buttons = [...document.querySelectorAll('.move-btn')];
  const enabled = buttons.find((b) => !b.disabled);
  if (!enabled) return false;
  enabled.click();
  return true;
}

function moveButtonCount() {
  return document.querySelectorAll('.move-btn').length;
}

describe('Battle Arena view — turn loop (regression)', () => {
  let el;

  beforeEach(() => {
    resetChallenge();
    document.body.innerHTML = '';
    el = document.createElement('section');
    el.id = 'project-view';
    document.body.appendChild(el);
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  it('keeps the move grid clickable across multiple turns', () => {
    startChallenge('pewter', [1, 7, 25]);
    renderBattleArena(el);

    // Intro screen → Begin Battle.
    const begin = [...el.querySelectorAll('button')].find((b) =>
      b.textContent.includes('Begin Battle'),
    );
    expect(begin, 'Begin Battle button should exist on the intro screen').toBeTruthy();
    begin.click();

    // Fighting phase: the 2×2 move grid must be present.
    expect(moveButtonCount()).toBeGreaterThan(0);
    expect(el.querySelector('.battle-message'), 'message box should render').toBeTruthy();

    // Turn 1.
    expect(clickFirstMoveButton(), 'a move button should be clickable on turn 1').toBe(true);

    // Turn 2+ — the exact regression: after the first exchange the grid
    // must still render and stay clickable until the battle concludes.
    let turns = 0;
    while (turns < 30) {
      const over =
        el.textContent.includes('You won the battle') ||
        el.textContent.includes('You lost the battle') ||
        el.querySelector('.btn--primary')?.textContent.includes('Face the next trainer');
      if (over) break;

      // mustSwitch? pick the first enabled party row.
      const forced = [...el.querySelectorAll('.party-row')].find((b) => !b.disabled);
      if (forced && el.textContent.includes('choose a replacement')) {
        forced.click();
        turns++;
        continue;
      }

      if (!clickFirstMoveButton()) {
        // No enabled move button and not over → possibly all PP out; the
        // struggle note should be visible and any button still clickable.
        const any = el.querySelector('.move-btn');
        expect(any, 'move buttons should still exist after turn 1').toBeTruthy();
        break;
      }
      turns++;
    }

    // Either the battle concluded (possibly after a single KO — early
    // turns can end encounters outright) or the grid is still there and
    // enabled. The regression this guards is a STALL: not concluding AND
    // no clickable grid.
    const concluded =
      el.textContent.includes('You won the battle') ||
      el.textContent.includes('You lost the battle') ||
      el.textContent.includes('Face the next trainer');
    if (!concluded) {
      expect(
        turns,
        'a live battle must have progressed past the first exchange',
      ).toBeGreaterThanOrEqual(2);
      expect(moveButtonCount()).toBeGreaterThan(0);
    }
  });

  it('holds the battlefield to play the final KO before cutting screens', () => {
    vi.useFakeTimers();
    startChallenge('pewter', [1, 7, 25]);
    renderBattleArena(el);
    [...el.querySelectorAll('button')].find((b) =>
      b.textContent.includes('Begin Battle'),
    ).click();

    // Play turns until the first battle resolves.
    let ended = false;
    for (let i = 0; i < 40 && !ended; i++) {
      if (/You (won|lost) the battle/.test(el.textContent)) {
        ended = true;
        break;
      }
      const forced = [...el.querySelectorAll('.party-row')].find((b) => !b.disabled);
      if (forced && el.textContent.includes('choose a replacement')) {
        forced.click();
        continue;
      }
      if (!clickFirstMoveButton()) {
        ended = true;
        break;
      }
    }
    expect(ended, 'the battle should resolve within 40 clicks').toBe(true);

    // The KO sequence must be playing on the FIELD — the next screen must
    // NOT have appeared yet, even though the controller already finished.
    expect(el.querySelector('.battle-scene'), 'battlefield should still be on screen').toBeTruthy();
    expect(
      el.textContent,
      'next-trainer screen must not appear before the KO plays out',
    ).not.toContain('Face the next trainer');

    // Advance past the resolution timeline (cues + closing beat).
    vi.advanceTimersByTime(15_000);

    // Now the scene cuts to the destination screen.
    expect(
      el.querySelector('.battle-scene'),
      'battlefield should be replaced once the KO sequence resolves',
    ).toBeNull();
    expect(el.querySelector('.btn')).toBeTruthy();
  });

  it('opens the Switch and Bag panels from the action row', () => {
    startChallenge('pewter', [1, 7, 25]);
    renderBattleArena(el);
    [...el.querySelectorAll('button')].find((b) => b.textContent.includes('Begin Battle')).click();

    const switchBtn = [...el.querySelectorAll('.battle-actions .btn')].find(
      (b) => b.textContent.trim() === 'Switch',
    );
    const bagBtn = [...el.querySelectorAll('.battle-actions .btn')].find((b) =>
      b.textContent.includes('Bag'),
    );
    expect(switchBtn, 'Switch button should exist').toBeTruthy();
    expect(bagBtn, 'Bag button should exist').toBeTruthy();

    switchBtn.click();
    const partyRows = el.querySelectorAll('.party-row');
    expect(partyRows.length, 'party picker should appear').toBe(3);

    bagBtn.click();
    const bagRows = el.querySelectorAll('.bag-row');
    expect(bagRows.length, 'bag should list the fixed allotment').toBeGreaterThan(0);
  });

  it('re-renders correctly when a fresh challenge replaces an old one', () => {
    // First challenge, one turn.
    startChallenge('pewter', [1, 7, 25]);
    renderBattleArena(el);
    [...el.querySelectorAll('button')].find((b) => b.textContent.includes('Begin Battle')).click();
    clickFirstMoveButton();

    // New challenge (identity change) — the view must build a NEW
    // controller instead of reusing the stale one.
    resetChallenge();
    startChallenge('pewter', [7, 25, 4]);
    renderBattleArenaGuard(el);

    const begin = [...el.querySelectorAll('button')].find((b) =>
      b.textContent.includes('Begin Battle'),
    );
    expect(begin, 'fresh challenge should show a fresh intro screen').toBeTruthy();
    begin.click();
    expect(clickFirstMoveButton(), 'new challenge battle should be clickable').toBe(true);
  });
});

/** Small guard so the test reads cleanly if renderBattleArena throws. */
function renderBattleArenaGuard(el) {
  renderBattleArena(el);
}