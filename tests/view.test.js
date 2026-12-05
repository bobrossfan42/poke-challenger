/**
 * @vitest-environment happy-dom
 *
 * Battle Arena VIEW tests (Phase 4 regression): drive the actual DOM the
 * way a player does — click "Begin Battle", click move buttons, click
 * Switch/Bag — and assert the UI keeps responding. These exist because the
 * headless controller tests cannot catch view-layer stalls.
 */

import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import { readFileSync } from 'node:fs';
import { registerAllGyms } from '../src/data/gyms/index.js';
import {
  beginEncounter,
  getChallenge,
  recordEncounterResult,
  resetChallenge,
  startChallenge,
} from '../src/state/challenge.js';
import { renderBattleArena, setPlaybackEnabled } from '../src/ui/views/battleArena.js';
import { renderGymSelection } from '../src/ui/views/gymSelection.js';
import { renderPreparation } from '../src/ui/views/preparation.js';
import { renderResults } from '../src/ui/views/results.js';
import { renderPokedex } from '../src/ui/views/pokedex.js';
import { renderLoginPage } from '../src/ui/pages/loginPage.js';
import { renderContactPage } from '../src/ui/pages/contactPage.js';
import { signIn, signOut } from '../src/state/session.js';
import {
  recordRun,
  recordChallengeResult,
  resetHistory,
} from '../src/state/history.js';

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

describe('Battle Arena view — type-tinted move buttons', () => {
  let el;

  beforeEach(() => {
    resetChallenge();
    setPlaybackEnabled(false);
    document.body.innerHTML = '';
    el = document.createElement('section');
    document.body.appendChild(el);
  });

  it('tints every move button with its Gen III type color', () => {
    // Bulbasaur lead: vinewhip/sleeppowder (Grass) + tackle/growl (Normal)
    // — all four moves map to Gen III type colors.
    startChallenge('pewter', [1, 7, 25]);
    renderBattleArena(el);
    [...el.querySelectorAll('button')]
      .find((b) => b.textContent.includes('Begin Battle'))
      .click();

    const buttons = [...el.querySelectorAll('.move-btn')];
    expect(buttons).toHaveLength(4);
    for (const btn of buttons) {
      expect(btn.classList.contains('move-btn--typed')).toBe(true);
      expect(btn.style.getPropertyValue('--move-type')).toContain('--type-');
    }
  });

  it('anchors a rocky battle platform inside each sprite quadrant', () => {
    startChallenge('pewter', [1, 7, 25]);
    renderBattleArena(el);
    [...el.querySelectorAll('button')]
      .find((b) => b.textContent.includes('Begin Battle'))
      .click();

    const enemy = el.querySelector('.battle-quadrant--enemy');
    const player = el.querySelector('.battle-quadrant--player');
    // Platform is the quadrant's FIRST child (sprite paints over it) and
    // lives in the same quadrant as its sprite: alignment by construction.
    expect(enemy.firstElementChild.classList.contains('battle-platform--enemy')).toBe(true);
    expect(player.firstElementChild.classList.contains('battle-platform--player')).toBe(true);
    expect(enemy.querySelector('.battle-sprite')).toBeTruthy();
    expect(player.querySelector('.battle-sprite')).toBeTruthy();
  });
});

describe('Between-battle screens — intermission / results / preparation', () => {
  let el;

  beforeEach(() => {
    resetChallenge();
    setPlaybackEnabled(false); // instant renders, no timers
    document.body.innerHTML = '';
    el = document.createElement('section');
    el.id = 'project-view';
    document.body.appendChild(el);
  });

  it('intermission: two-panel layout, sprite-carrying bag rows, party condition', () => {
    startChallenge('pewter', [1, 7, 25]);
    renderBattleArena(el);
    [...el.querySelectorAll('button')]
      .find((b) => b.textContent.includes('Begin Battle'))
      .click();

    // Fight Youngster Milo (two Pokémon) to the intermission, handling
    // forced switches the same way the turn-loop test does.
    for (let i = 0; i < 120 && !el.querySelector('.intermission'); i++) {
      if (clickFirstMoveButton()) continue;
      const forced = [...el.querySelectorAll('.party-row')].find(
        (b) => !b.disabled && el.textContent.includes('choose a replacement'),
      );
      if (forced) {
        forced.click();
        continue;
      }
      break;
    }

    const inter = el.querySelector('.intermission');
    expect(inter, 'battle should reach the intermission screen').toBeTruthy();

    // Two-panel grid: party condition + recovery bag.
    expect(inter.querySelectorAll('.intermission-panel')).toHaveLength(2);

    // Party condition rows carry type badges; live rows show a PP readout
    // (fainted rows read "Fainted" instead — at least one mon survived,
    // or the battle would have ended in defeat).
    const rows = inter.querySelectorAll('.party-row--static');
    expect(rows).toHaveLength(3);
    expect(rows[0].querySelector('.type-badges')).toBeTruthy();
    const withPP = [...rows].filter((r) => r.textContent.includes('PP'));
    expect(withPP.length).toBeGreaterThan(0);

    // Bag: stock chips always render with item icons.
    const chips = inter.querySelectorAll('.bag-stock__chip');
    expect(chips.length).toBeGreaterThan(0);
    expect(chips[0].querySelector('img')).toBeTruthy();

    // Use rows carry BOTH the item icon and the target mon sprite; a
    // spotless team shows the "no item uses" note instead.
    const useRows = inter.querySelectorAll('.bag-row--use');
    if (useRows.length) {
      expect(
        useRows[0].querySelector('img.bag-row__sprite:not(.bag-row__sprite--mon)'),
      ).toBeTruthy();
      expect(useRows[0].querySelector('img.bag-row__sprite--mon')).toBeTruthy();
    } else {
      expect(inter.textContent).toContain('No item uses right now');
    }

    // Generic continue button — no opponent-name spoiler.
    const next = [...inter.querySelectorAll('button')].find((b) =>
      b.textContent.includes('Face the next trainer'),
    );
    expect(next).toBeTruthy();
    expect(inter.textContent).not.toContain('Face Lass Dana');

    // Deployment order: every row carries ▲▼ arrows; the first row's ▲ is
    // disabled; ▼ on the first row swaps the top two in the store.
    const firstRow = inter.querySelector('.party-row--static');
    const arrows = firstRow.querySelectorAll('.party-reorder__btn');
    expect(arrows).toHaveLength(2);
    expect(arrows[0].disabled).toBe(true);
    const namesBefore = getChallenge().team.map((m) => m.name);
    arrows[1].click();
    const namesAfter = getChallenge().team.map((m) => m.name);
    expect(namesAfter[0]).toBe(namesBefore[1]);
    expect(namesAfter[1]).toBe(namesBefore[0]);
  });

  it('results: won challenge shows badge art, colored record, and item icons', () => {
    startChallenge('pewter', [1, 7, 25]);
    for (let i = 0; i < 3; i++) recordEncounterResult(true);
    renderResults(el);

    // Victory badge moment.
    expect(el.querySelector('.results-badge svg')).toBeTruthy();
    expect(el.textContent).toContain('Boulder Badge earned');

    // Route record: all three wins colored as wins.
    expect(el.querySelectorAll('.results-list__win')).toHaveLength(3);
    expect(el.querySelectorAll('.results-list__loss')).toHaveLength(0);

    // Leftover items carry their icons.
    const chips = [...el.querySelectorAll('.team-slot--filled')];
    expect(chips.length).toBeGreaterThan(0);
    expect(chips.every((c) => c.querySelector('img'))).toBe(true);
  });

  it('preparation: route copy names two trainers; pool cards show base stats', () => {
    renderPreparation(el);
    const text = el.textContent.replace(/\s+/g, ' ');
    expect(text).toContain('two Gym Trainers');
    expect(text).not.toContain('five Gym Trainers');

    const stats = el.querySelector('.pool-card__stats');
    expect(stats).toBeTruthy();
    expect(stats.textContent).toMatch(/HP \d+ · ATK \d+ · DEF \d+/);
  });

  it('preparation: team slots can be reordered before the challenge begins', () => {
    renderPreparation(el);

    // Select the first three pool cards (insertion order = slot order).
    const cards = [...el.querySelectorAll('.card--selectable')];
    cards[0].click();
    cards[1].click();
    cards[2].click();

    const slotNames = () =>
      [...el.querySelectorAll('#team-slots .team-slot--filled img')].map((i) => i.alt);
    const before = slotNames();
    expect(before).toHaveLength(3);

    // Each filled slot carries ▲▼; slot 1's ▲ moves it ahead of slot 0.
    const arrows = [...el.querySelectorAll('#team-slots .party-reorder__btn')];
    expect(arrows).toHaveLength(6);
    expect(arrows[0].disabled).toBe(true); // slot 0's ▲
    arrows[2].click(); // slot 1's ▲
    const after = slotNames();
    expect(after[0]).toBe(before[1]);
    expect(after[1]).toBe(before[0]);
    expect(after[2]).toBe(before[2]);

    // Clean up: deselect all three so later tests start clean.
    [...el.querySelectorAll('.card--selected')].forEach((card) => card.click());
  });
});

describe('Gym Selection view — challenge card', () => {
  let el;

  beforeEach(() => {
    resetChallenge();
    document.body.innerHTML = '';
    el = document.createElement('section');
    document.body.appendChild(el);
  });

  it('renders the centered Pewter card with badge art, leader portrait and CTA', () => {
    renderGymSelection(el);

    expect(el.querySelector('.gym-list')).toBeTruthy();
    const card = el.querySelector('.gym-card');
    expect(card).toBeTruthy();
    expect(card.classList.contains('gym-card--rock')).toBe(true);
    expect(card.querySelector('.gym-card__title').textContent).toBe('Pewter Gym Challenge');
    expect(card.querySelector('.gym-card__city').textContent).toContain('Pewter City');

    // Reward badge art + name.
    expect(card.querySelector('.gym-badge svg')).toBeTruthy();
    expect(card.querySelector('.gym-card__badge-name').textContent).toBe('Boulder Badge');

    // Brock's FRLG portrait.
    const portrait = card.querySelector('.gym-card__portrait');
    expect(portrait).toBeTruthy();
    expect(portrait.getAttribute('src') ?? portrait.getAttribute('src')).toContain('brock');

    // Route summary reflects the two-trainer route.
    expect(card.querySelector('.gym-card__meta').textContent).toContain(
      '2 Gym Trainers + Leader',
    );

    // Allotment preview: sprite-carrying chips, never raw slugs.
    const chips = card.querySelectorAll('.gym-card__stock .bag-stock__chip');
    expect(chips).toHaveLength(2); // Potion ×2 + Full Heal ×1
    expect(chips[0].querySelector('img')).toBeTruthy();
    expect(card.textContent).not.toContain('items:');

    // CTA navigates to Team Preparation.
    const cta = [...card.querySelectorAll('button')].find((b) =>
      b.textContent.includes('Start Challenge'),
    );
    expect(cta).toBeTruthy();
    cta.click();
    expect(window.location.hash).toContain('/project/prepare');
  });

  it('offers a restart CTA + continue banner when a challenge is active', () => {
    startChallenge('pewter', [1, 7, 25]);
    renderGymSelection(el);

    expect(el.querySelector('.notice')).toBeTruthy();
    const cta = [...el.querySelectorAll('button')].find((b) =>
      b.textContent.includes('New challenge'),
    );
    expect(cta).toBeTruthy();
  });

  it('the allotment chip row respects the gym card horizontal inset (source guard)', () => {
    // happy-dom does not load the app stylesheet, so computed padding cannot
    // be asserted from the DOM. This guards the convention at the source
    // level: .gym-card has no padding of its own (the banner is full-bleed),
    // so every direct-child section — including the allotment chips — must
    // carry the shared horizontal inset or it visibly misaligns.
    const css = readFileSync('src/styles/components.css', 'utf8'); // vitest cwd = project root
    const rule = css.match(/\.gym-card__stock\s*\{([^}]*)\}/);
    expect(rule, '.gym-card__stock rule missing from components.css').toBeTruthy();
    expect(rule[1]).toMatch(/padding:\s*0\s+var\(--space-4\)/);
  });
});

describe('Battle Arena view — turn loop (regression)', () => {
  let el;

  beforeEach(() => {
    resetChallenge();
    setPlaybackEnabled(false); // fast, deterministic tests: instant renders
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

  it('reveals a resolved turn exchange-by-exchange, not all at once', () => {
    vi.useFakeTimers();
    setPlaybackEnabled(true);
    startChallenge('pewter', [1, 7, 25]); // species 1 = Bulbasaur leads
    renderBattleArena(el);
    [...el.querySelectorAll('button')].find((b) =>
      b.textContent.includes('Begin Battle'),
    ).click();

    const logLines = () => el.querySelectorAll('.battle-message p').length;
    const hpTexts = () =>
      [...el.querySelectorAll('.combatant-info__hp')].map((n) => n.textContent);
    const before = { hp: hpTexts(), lines: logLines() };

    clickFirstMoveButton();

    // If the battle ended on the very first exchange, the resolution
    // flow takes over — nothing to assert about turn playback here.
    const endedImmediately = /You (won|lost) the battle/.test(el.textContent);
    if (!endedImmediately) {
      // Controls stay visible but unselectable while the turn reveals.
      expect(moveButtonCount(), 'move grid stays visible during playback').toBeGreaterThan(0);
      const gridButtons = [...el.querySelectorAll('.move-btn')];
      expect(
        gridButtons.every((b) => b.disabled),
        'move buttons must be disabled during playback',
      ).toBe(true);

      // Frame 0 shows the PRE-turn state: even though the engine already
      // resolved the whole turn, the screen must not have jumped to it.
      expect(hpTexts(), 'frame 0 shows pre-turn HP').toEqual(before.hp);
      expect(logLines(), 'frame 0 shows the pre-turn log').toBe(before.lines);

      // One beat in: the first exchange has been revealed — the log has
      // grown, but NOT the whole turn.
      vi.advanceTimersByTime(1_000);
      const mid = logLines();
      expect(mid, 'log grows as frames reveal').toBeGreaterThan(before.lines);

      // After the full timeline: controls return and the screen matches
      // the engine's resolved state (or the battle ended → destination).
      vi.advanceTimersByTime(20_000);
      const ended =
        /You (won|lost) the battle/.test(el.textContent) ||
        !el.querySelector('.battle-scene');
      if (!ended) {
        expect(moveButtonCount(), 'move grid returns after playback').toBeGreaterThan(0);
        expect(
          [...el.querySelectorAll('.move-btn')].some((b) => !b.disabled),
          'move buttons must be actionable again after playback',
        ).toBe(true);
        // The player's lead HP on screen must match the live store.
        const ch = getChallenge();
        const lead = ch.team[0];
        const shown = hpTexts();
        const leadText = `${lead.hp} / ${lead.maxHp} HP`;
        expect(
          shown.some((t) => t === leadText) || lead.fainted,
          'displayed HP must match the resolved engine state',
        ).toBe(true);
      }
    }
  });

  it('holds the battlefield to play the final KO before cutting screens', () => {
    vi.useFakeTimers();
    setPlaybackEnabled(true); // the ending now plays through the timeline too
    startChallenge('pewter', [1, 7, 25]);
    renderBattleArena(el);
    [...el.querySelectorAll('button')].find((b) =>
      b.textContent.includes('Begin Battle'),
    ).click();

    // Play turns until the battlefield cuts to the destination screen.
    // Every click starts a timeline playback; advance past it before the
    // next click (controls are disabled mid-playback by design).
    let ended = false;
    for (let i = 0; i < 60 && !ended; i++) {
      if (!el.querySelector('.battle-scene')) {
        ended = true; // already cut to the destination screen
        break;
      }
      const forced = [...el.querySelectorAll('.party-row')].find((b) => !b.disabled);
      if (forced && el.textContent.includes('choose a replacement')) {
        forced.click();
        vi.advanceTimersByTime(8_000);
        continue;
      }
      if (!clickFirstMoveButton()) {
        // No enabled move button: playback in progress — let it finish.
        vi.advanceTimersByTime(8_000);
        continue;
      }
      // Right after the click (this turn — possibly the battle-ending KO):
      // the sequence plays on the FIELD; the next screen must not appear.
      expect(
        el.querySelector('.battle-scene'),
        'battlefield holds while the turn plays out',
      ).toBeTruthy();
      expect(
        el.textContent,
        'next-trainer screen must not appear before playback resolves',
      ).not.toContain('Face the next trainer');
      vi.advanceTimersByTime(8_000);
    }
    expect(ended, 'the battle should resolve within 60 turns').toBe(true);

    // The scene has now cut to the destination screen.
    expect(
      el.querySelector('.battle-scene'),
      'battlefield should be replaced once playback resolves',
    ).toBeNull();
    expect(el.querySelector('.btn')).toBeTruthy();
  });

  it('shows classic pokeball party indicators for the opponent team', () => {
    // Encounter 0 (Youngster Milo) fields two Pokémon → two pips in the
    // trainer banner.
    startChallenge('pewter', [1, 7, 25]);
    renderBattleArena(el);
    [...el.querySelectorAll('button')].find((b) =>
      b.textContent.includes('Begin Battle'),
    ).click();
    expect(el.querySelectorAll('.party-pokes__ball').length).toBe(2);
    expect(el.querySelectorAll('.party-pokes__ball--fainted').length).toBe(0);

    // Encounter 1 (Lass Dana) fields two Pokémon → two pips.
    resetChallenge();
    startChallenge('pewter', [1, 7, 25]);
    getChallenge().encounterIndex = 1;
    beginEncounter(); // rebuild the opponent roster for the new encounter
    renderBattleArena(el);
    [...el.querySelectorAll('button')].find((b) =>
      b.textContent.includes('Begin Battle'),
    ).click();
    // Pips live in the trainer banner (tied to the portrait/name).
    const banner = el.querySelector('.trainer-banner');
    expect(banner.querySelectorAll('.party-pokes__ball').length).toBe(2);
    expect(banner.querySelectorAll('.party-pokes__ball--fainted').length).toBe(0);
  });

  it('plays the faint animation on the KO frame (persistent hide must not mask it)', () => {
    vi.useFakeTimers();
    setPlaybackEnabled(true);
    startChallenge('pewter', [1, 7, 25]);
    renderBattleArena(el);
    [...el.querySelectorAll('button')].find((b) =>
      b.textContent.includes('Begin Battle'),
    ).click();

    let sawFaintFrame = false;
    let faintSide = null;
    for (let turn = 0; turn < 20 && !sawFaintFrame; turn++) {
      if (!clickFirstMoveButton()) {
        vi.advanceTimersByTime(8_000); // playback mid-reveal
        continue;
      }
      // Sample finely: the faint frame owns the screen for ~1000ms.
      for (let k = 0; k < 30; k++) {
        vi.advanceTimersByTime(100);
        const faintQuads = [...el.querySelectorAll('.sprite-anim--faint')];
        if (faintQuads.length) {
          sawFaintFrame = true;
          faintSide = faintQuads[0].dataset.side;
          for (const q of faintQuads) {
            expect(
              q.classList.contains('battle-quadrant--fainted'),
              'the instant-hide class must not mask the faint animation',
            ).toBe(false);
          }
          // The banner must still show the CURRENT trainer during KO
          // playback: the route advances the instant the battle ends, but
          // the trainer's portrait/name must not flip mid-faint.
          const bannerText = el.querySelector('.trainer-banner')?.textContent ?? '';
          expect(bannerText, 'banner keeps the current trainer during playback').toContain(
            'Milo',
          );
          expect(bannerText, 'banner must not flip to the next trainer').not.toContain('Dana');
          break;
        }
        if (!el.querySelector('.battle-scene')) break; // cut to destination
      }
      if (!el.querySelector('.battle-scene')) break;
    }
    expect(sawFaintFrame, 'a KO should occur within 20 turns').toBe(true);

    // No redisplay: a beat after the faint frame, a STILL-fainted Pokémon
    // must be hidden again — it may never pop back into view between
    // frames (regression: the hide-suppression used to be a timed window,
    // so the next frame redisplayed the fallen Pokémon before the cut).
    if (faintSide) {
      // Sample the whole post-faint window (next frame + playback end):
      // whenever the battlefield is up and the fainted side still reads
      // 0 HP, its sprite must be hidden — never redisplayed.
      for (let k = 0; k < 12; k++) {
        vi.advanceTimersByTime(150);
        const scene = el.querySelector('.battle-scene');
        if (!scene) break; // cut to destination — nothing left to check
        const hpText =
          el.querySelector(`.combatant-info--${faintSide} .combatant-info__hp`)?.textContent ??
          '';
        if (hpText.startsWith('0 /')) {
          const quad = scene.querySelector(`.battle-quadrant[data-side="${faintSide}"]`);
          // Hidden = persistent hide class OR mid-fade animation class.
          // Neither = the redisplay bug (fully visible fallen Pokémon).
          expect(
            quad &&
              (quad.classList.contains('battle-quadrant--fainted') ||
                quad.classList.contains('sprite-anim--faint')),
            'a fainted Pokémon must not redisplay between frames',
          ).toBe(true);
        }
      }
    }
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
describe('UI overhaul pass 2 — Pokédex / Trainer Account / Contact', () => {
  let el;

  beforeEach(() => {
    document.body.innerHTML = '';
    el = document.createElement('section');
    document.body.appendChild(el);
  });

  describe('Pokédex', () => {
    it('renders all 151 cards with type accents and status chips', () => {
      renderPokedex(el);
      const cards = [...el.querySelectorAll('.dex-card')];
      expect(cards).toHaveLength(151);
      for (const card of cards) {
        expect(card.style.getPropertyValue('--dex-accent')).toContain('--type-');
        const status = card.querySelector('.dex-card__status');
        expect(status).toBeTruthy();
        expect(['Battle-ready ✓', 'Dex data only']).toContain(status.textContent);
      }
      // Bulbasaur's accent is its primary type (Grass).
      const bulba = cards.find((c) =>
        c.querySelector('.dex-card__name').textContent === 'Bulbasaur',
      );
      expect(bulba.style.getPropertyValue('--dex-accent')).toBe('var(--type-grass)');
    });

    it('the type filter narrows the grid and keeps accents consistent', () => {
      renderPokedex(el);
      const select = el.querySelector('select');
      select.value = 'fire';
      select.dispatchEvent(new Event('change'));
      const cards = [...el.querySelectorAll('.dex-card')];
      expect(cards.length).toBeGreaterThan(0);
      expect(cards.length).toBeLessThan(151);
      for (const card of cards) {
        expect(card.style.getPropertyValue('--dex-accent')).toBe('var(--type-fire)');
      }
    });

    it('selecting a card fills the detail panel with stats, abilities, and entry', () => {
      renderPokedex(el);
      const detail = el.querySelector('#dex-detail');
      // Initial selection: the first Pokédex entry.
      expect(detail.querySelector('.dex-panel__name').textContent).toBe('Bulbasaur');
      expect(detail.querySelector('.dex-panel__sprite-wrap')).toBeTruthy();

      const charmander = [...el.querySelectorAll('.dex-card')].find((c) =>
        c.querySelector('.dex-card__name').textContent === 'Charmander',
      );
      charmander.click();

      expect(detail.querySelector('.dex-panel__name').textContent).toBe('Charmander');
      expect(detail.querySelectorAll('.dex-stat')).toHaveLength(6);
      expect(detail.querySelector('.dex-entry').textContent.length).toBeGreaterThan(10);
      expect(detail.querySelector('.dex-abilities').textContent).toContain('Abilities');
      expect(detail.querySelector('.dex-facts').textContent).toContain('Height');
    });
  });

  describe('Trainer Account', () => {
    it('shows segmented tabs; confirm-password stays hidden until Register', () => {
      renderLoginPage(el);
      expect(el.querySelector('.auth-page')).toBeTruthy();
      const tabs = [...el.querySelectorAll('.auth-tab')];
      expect(tabs).toHaveLength(2);
      expect(tabs[0].classList.contains('auth-tab--active')).toBe(true);

      // The submit button carries its label from first render (regression
      // guard for the unlabeled-nub bug) and sits in the shared-size row.
      const submitBtn = el.querySelector('button[type="submit"]');
      expect(submitBtn).toBeTruthy();
      expect(submitBtn.textContent).toBe('Sign In');
      expect(submitBtn.closest('.auth-actions')).toBeTruthy();

      const confirmField = [...el.querySelectorAll('.form__field')].find((f) =>
        f.querySelector('.form__label')?.textContent === 'Confirm password',
      );
      expect(confirmField).toBeTruthy();
      expect(confirmField.hidden).toBe(true);

      tabs[1].click();
      expect(tabs[1].classList.contains('auth-tab--active')).toBe(true);
      expect(tabs[0].classList.contains('auth-tab--active')).toBe(false);
      expect(confirmField.hidden).toBe(false);
      expect(submitBtn.textContent).toBe('Create Account');
    });

    it('signed-in state shows the account panel with the email', () => {
      signIn('ash@example.com');
      try {
        renderLoginPage(el);
        const panel = el.querySelector('.auth-signed-in');
        expect(panel).toBeTruthy();
        expect(panel.querySelector('.auth-signed-in__email').textContent).toBe('ash@example.com');
      } finally {
        signOut();
      }
      renderLoginPage(el);
      expect(el.querySelector('.auth-signed-in')).toBeFalsy();
      expect(el.querySelector('.auth-tabs')).toBeTruthy();
    });
  });

  describe('Contact', () => {
    it('does not fake a successful send when delivery is unconfigured', async () => {
      renderContactPage(el);
      const form = el.querySelector('.contact-feedback form');
      const inputs = form.querySelectorAll('.form__input');
      inputs[0].value = 'Ash';
      inputs[1].value = 'ash@example.com';
      form.querySelector('textarea').value = 'Great gym challenge!';
      form.dispatchEvent(new Event('submit', { cancelable: true }));
      await new Promise((r) => setTimeout(r, 0));
      const status = form.querySelector('p.form__error');
      expect(status.textContent).toContain('not configured');
      expect(status.textContent).not.toContain('Thanks');
    });

    it('renders the info + feedback panels in a themed grid', () => {
      renderContactPage(el);
      expect(el.querySelector('.contact-page')).toBeTruthy();
      expect(el.querySelector('.contact-grid')).toBeTruthy();
      expect(el.querySelector('.contact-info')).toBeTruthy();
      expect(el.querySelector('.contact-feedback')).toBeTruthy();
    });

    it('validates feedback before "sending"', () => {
      renderContactPage(el);
      const form = el.querySelector('form');
      form.dispatchEvent(new Event('submit', { cancelable: true }));
      const errors = [...form.querySelectorAll('.form__error')].map((e) => e.textContent);
      expect(errors.some((t) => t.toLowerCase().includes('name'))).toBe(true);
      expect(form.textContent).not.toContain('Thanks!');
    });
  });
});

describe('Badge case & run history (account page)', () => {
  beforeEach(() => {
    resetHistory();
    resetChallenge();
    document.body.innerHTML = '';
  });

  it('shows the stacked badge ledger and newest-first run history', () => {
    for (let i = 0; i < 3; i++) {
      recordRun({ gymId: 'pewter', outcome: 'won', badgeAwarded: true, team: [1] });
    }
    const el = document.createElement('section');
    document.body.appendChild(el);
    renderLoginPage(el);

    const chip = el.querySelector('.badge-case__count');
    expect(chip).toBeTruthy();
    expect(chip.textContent).toBe('×3');

    const rows = [...el.querySelectorAll('.history-list li')];
    expect(rows).toHaveLength(3);
    expect(rows[0].classList.contains('history-list__win')).toBe(true);
    expect(rows[0].textContent).toContain('Victory');
  });

  it('shows an empty case before any run', () => {
    const el = document.createElement('section');
    document.body.appendChild(el);
    renderLoginPage(el);
    expect(el.querySelector('.badge-case').textContent).toContain('No badges yet');
    expect(el.querySelector('.history-list').textContent).toContain('No runs recorded');
  });
});

describe('Results badge ledger line', () => {
  beforeEach(() => {
    resetHistory();
    resetChallenge();
    document.body.innerHTML = '';
  });

  it('shows the running badge total after a won challenge', () => {
    startChallenge('pewter', [1, 7, 25]);
    let guard = 0;
    while (getChallenge().phase === 'battling' && guard++ < 10) {
      beginEncounter();
      recordEncounterResult(true);
    }
    expect(getChallenge().phase).toBe('won');
    // Mirror the controller: a resolved challenge lands in the history store.
    recordChallengeResult(getChallenge());

    const el = document.createElement('section');
    document.body.appendChild(el);
    renderResults(el);

    const total = el.querySelector('.results-badge__total');
    expect(total).toBeTruthy();
    expect(total.textContent).toContain('×1');
  });
});
