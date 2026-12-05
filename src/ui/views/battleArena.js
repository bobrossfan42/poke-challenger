/**
 * Battle Arena view (Phase 4.4) — fully manual, engine-driven battles.
 *
 * Layout (classic battle-scene arrangement):
 *
 *   +------------------------+----------------------+
 *   | opponent info panel    | opponent front sprite|
 *   +------------------------+----------------------+
 *   | player back sprite     | player info panel    |
 *   +------------------------+----------------------+
 *   | trainer banner + battle log (full width)      |
 *   +----------------------------------+-------------+
 *   | moves 2x2 grid                  | move detail |
 *   +----------------------------------+-------------+
 *   | Switch / Bag action panels                      |
 *   +-------------------------------------------------+
 *
 * All battle calculations live in the engine (src/engine/); this view only
 * renders controller state and forwards player input. No mock data.
 */

import { notice } from '../../components/notice.js';
import { typeBadges, GEN3_TYPES } from '../../components/typeBadge.js';
import { hpBar } from '../../components/hpBar.js';
import { pokemonSprite } from '../../data/sprites.js';
import { trainerSpriteUrl } from '../../data/trainerSprites.js';
import { itemDisplay } from '../../data/items.js';
import { getMove } from '../../engine/moveCatalog.js';
import { getChallenge, getGymConfig, resetChallenge } from '../../state/challenge.js';
import { gymBadgeArt } from '../../components/gymBadgeArt.js';
import {
  gymSceneArt,
  attachSceneParallax,
  attachSceneClickDust,
} from '../../components/gymSceneArt.js';
import { createBattleController } from '../battleController.js';
import {
  cueClass,
  cueSpanMs,
  eventToCue,
  prefersReducedMotion,
  sceneCueClass,
} from '../battleAnimations.js';
import { navigate, ROUTES } from '../router.js';

const STATUS_LABELS = { psn: 'PSN', brn: 'BRN', par: 'PAR', slp: 'SLP', frz: 'FRZ' };

/** Controller survives sub-nav clicks within this tab (module-level). */
let controller = null;

/** The challenge object this controller was built from (identity check:
 * a fresh startChallenge must never reuse a stale controller). */
let controllerFor = null;

/** Last cue batch the view played (avoids replaying on re-renders). */
let lastPlayedBatch = -1;

/** Turn-timeline playback: the engine resolves a whole turn synchronously,
 * but the view reveals it frame-by-frame so HP and the log drain in turn
 * order (one exchange at a time) instead of everything landing at once.
 * `playback` = { batch, index } while a timeline is being revealed. */
let playbackBatch = -1;
let playback = null;
let playbackEnabled = true;

/**
 * The side whose faint animation is playing on the CURRENT frame render.
 * The persistent `battle-quadrant--fainted` class hides the sprite
 * instantly — on the faint frame itself it must not be applied, or the
 * fade animation is masked. It is a per-render flag, NOT a timed window:
 * every later frame re-applies the hide, so a fainted Pokémon can never
 * redisplay between frames.
 */
let faintCueSide = null;

/** Test hook: disable frame-by-frame playback (instant final renders). */
export function setPlaybackEnabled(enabled) {
  playbackEnabled = enabled;
}

export function renderBattleArena(el) {
  el.innerHTML = '';

  const heading = document.createElement('div');
  heading.className = 'page-heading';
  heading.innerHTML = `
    <h1>Battle Arena</h1>
    <p>Face the Gym Trainers in order, then the Gym Leader. Every turn is
    yours to choose: a move, a switch, or an item.</p>
  `;
  el.appendChild(heading);

  const challenge = getChallenge();
  if (!challenge) {
    el.appendChild(
      notice('No active Gym Challenge. Prepare a team of three to begin.', 'warning'),
    );
    const btn = document.createElement('button');
    btn.className = 'btn btn--primary';
    btn.textContent = 'Go to Team Preparation';
    btn.addEventListener('click', () => {
      resetChallenge();
      controller = null;
      controllerFor = null;
      navigate(ROUTES.PROJECT_PREPARE);
    });
    el.appendChild(btn);
    return;
  }

  // (Re)create the controller when this view has none — or when the active
  // challenge is a different object than the one it was built from.
  if (!controller || controllerFor !== challenge) {
    controller = createBattleController({ onChange: () => renderBattleArena(el) });
    controllerFor = challenge;
    lastPlayedBatch = -1; // fresh controller → fresh cue-batch counter
    playback = null;
    faintCueSide = null;
  }

  const s = controller.getState();

  // Turn-timeline playback: reveal the resolved turn exchange-by-exchange.
  // This includes battle-ENDING turns — the KO must play out on the field
  // (strike → faint → beat) before cutting to the destination screen.
  const canPlay =
    playbackEnabled &&
    !prefersReducedMotion() &&
    s.timeline &&
    s.timeline.batch !== playbackBatch;
  if (canPlay) {
    playbackBatch = s.timeline.batch;
    lastPlayedBatch = s.cueBatch; // cues play per-frame, not via playCues
    playback = { batch: playbackBatch, index: 0 };
    schedulePlayback(s.timeline, el);
  }

  switch (s.phase) {
    case 'intro':
      el.appendChild(renderIntro(s));
      break;
    case 'fighting':
    case 'mustSwitch':
      el.appendChild(renderBattle(s));
      break;
    case 'intermission':
    case 'challengeOver':
      // While the ending turn's timeline plays, keep the battlefield up;
      // once it resolves, cut to the destination screen.
      if (playbackActive(s)) {
        el.appendChild(renderBattle(s));
      } else {
        el.appendChild(s.phase === 'intermission' ? renderIntermission(s) : renderChallengeOver(s));
      }
      break;
  }
}

/** True while a resolved turn is being revealed frame-by-frame. */
function playbackActive(s) {
  return !!playback && !!s.timeline && playback.batch === s.timeline.batch;
}

/* -------------------- phase: intro -------------------- */

function renderIntro(s) {
  const wrap = document.createElement('div');
  const enc = s.encounter;

  wrap.appendChild(renderTrainerBanner(enc));

  const panel = document.createElement('div');
  panel.className = 'panel';
  const p = document.createElement('p');
  const strong = document.createElement('strong');
  strong.textContent = `${enc.trainer.name} says:`;
  p.appendChild(strong);
  p.append(` “${enc.intro}”`);
  panel.appendChild(p);

  const meta = document.createElement('p');
  meta.className = 'muted data-mono';
  meta.textContent =
    `Encounter ${enc.index} — ${enc.kind === 'leader' ? 'Gym Leader battle (3 Pokémon)' : `Gym Trainer battle (${enc.team.length} Pokémon)`}`;
  panel.appendChild(meta);

  const btn = document.createElement('button');
  btn.className = 'btn btn--primary';
  btn.textContent = 'Begin Battle!';
  btn.addEventListener('click', () => controller.startBattle());
  panel.appendChild(btn);

  wrap.appendChild(panel);
  return wrap;
}

/* -------------------- phase: fighting / mustSwitch -------------------- */

function renderBattle(s) {
  const wrap = document.createElement('div');
  const b = s.battle;

  // During timeline playback, show the frame's state (mid-turn reveal)
  // instead of the controller's final state.
  const frame = currentPlaybackFrame(s);
  const snap = frame ? frame.snapshot : s.snapshot;
  const messages = frame ? frame.messages : s.messages;

  if (s.encounter || s.battleEncounter) {
    // Party pips live in the trainer banner (tied to the portrait), and
    // must track the playback frame so a pip greys as the KO reveals.
    // The banner shows the PINNED battle encounter: the store's live
    // encounter advances the instant the battle ends, and must not flip
    // to the next trainer mid-KO-playback.
    wrap.appendChild(
      renderTrainerBanner(
        s.battleEncounter ?? s.encounter,
        (frame ? frame.snapshot : snap).opponentParty,
      ),
    );
  }

  // Battle scene quadrants.
  const scene = renderScene(snap);
  wrap.appendChild(scene);

  // Message log.
  wrap.appendChild(renderLog(messages));

  // Attack animations: decorative layer over the event stream. The engine
  // never waits on these — messages and HP state update immediately.
  // During playback, cues are applied per-frame by schedulePlayback.
  if (!frame) playCues(scene, s);

  if (s.phase === 'mustSwitch') {
    wrap.appendChild(
      notice('Your active Pokémon fainted — choose a replacement.', 'warning'),
    );
    wrap.appendChild(
      renderPartyPicker((index) => controller.chooseForcedSwitch(index), {
        battle: b,
        excludeActive: false,
      }),
    );
    return wrap;
  }

  // Move grid + detail.
  wrap.appendChild(renderMoves(b));

  // Action panels: Switch and Bag.
  wrap.appendChild(renderActionPanels(b));

  // Mid-playback: controls stay VISIBLE but unselectable until the turn
  // has finished revealing (the player must not act on a mid-turn screen).
  if (frame) {
    for (const btn of wrap.querySelectorAll('button')) btn.disabled = true;
  }

  return wrap;
}

function renderTrainerBanner(enc, party) {
  const banner = document.createElement('div');
  banner.className = 'trainer-banner panel';

  const sprite = enc.trainer?.sprite;
  if (sprite) {
    const img = document.createElement('img');
    img.className = 'trainer-banner__sprite';
    img.src = trainerSpriteUrl(sprite);
    img.alt = `${enc.trainer.name} portrait`;
    img.loading = 'lazy';
    img.addEventListener('error', () => img.remove(), { once: true });
    banner.appendChild(img);
  }

  const text = document.createElement('div');
  const strong = document.createElement('strong');
  strong.textContent = `${enc.trainer.name} — ${enc.trainer.class}`;
  text.appendChild(strong);
  const sub = document.createElement('p');
  sub.className = 'muted';
  sub.style.margin = '0.25rem 0 0';
  sub.textContent =
    enc.kind === 'leader'
      ? 'Gym Leader — the challenge ends with this battle.'
      : `Gym Trainer ${enc.index} of the route.`;
  text.appendChild(sub);
  // Classic party indicators (mainline style): pokeball pips under the
  // trainer's name — one per opponent Pokémon, greyed out when fainted.
  // Absent on the intro screen (no party yet).
  const pokes = renderPartyPokes(party);
  if (pokes) text.appendChild(pokes);
  banner.appendChild(text);

  return banner;
}

function renderScene(snap) {
  const scene = document.createElement('div');
  scene.className = 'battle-scene panel';

  // Gym-themed backdrop (decorative layer; unknown gyms simply get none).
  const ch = getChallenge();
  const gym = ch ? getGymConfig(ch.gymId) : null;
  const scenery = gym
    ? gymSceneArt(String(gym.gym.specialty ?? '').toLowerCase())
    : null;
  if (scenery) {
    scene.appendChild(scenery);
    attachSceneParallax(scene, scenery);
    attachSceneClickDust(scene);
  }

  const oppInfo = document.createElement('div');
  oppInfo.className = 'battle-quadrant battle-quadrant--info';
  oppInfo.appendChild(renderCombatantPanel(snap.opponent, 'opponent'));
  scene.appendChild(oppInfo);

  const oppSprite = document.createElement('div');
  oppSprite.className = 'battle-quadrant battle-quadrant--sprite battle-quadrant--enemy';
  oppSprite.dataset.side = 'opponent';
  // A fainted Pokémon stays out of the scene across re-renders: the faint
  // animation class lives on a DOM element that re-renders destroy, so
  // the persisted state must carry it too (otherwise the sprite pops
  // back to life on the next frame/screen). EXCEPT while its faint
  // animation is playing — the instant-hide class would mask the fade.
  if (snap.opponent.fainted && faintCueSide !== 'opponent') {
    oppSprite.classList.add('battle-quadrant--fainted');
  }
  // Rocky battle platform: a DOM element inside the sprite quadrant sharing
  // the sprite's foot anchor, so it can never drift out of alignment.
  oppSprite.appendChild(battlePlatform('enemy'));
  oppSprite.appendChild(
    pokemonSprite(snap.opponent.speciesId, { alt: snap.opponent.name, className: 'battle-sprite' }),
  );
  scene.appendChild(oppSprite);

  const playerSprite = document.createElement('div');
  playerSprite.className = 'battle-quadrant battle-quadrant--sprite battle-quadrant--player';
  playerSprite.dataset.side = 'player';
  if (snap.player.fainted && faintCueSide !== 'player') {
    playerSprite.classList.add('battle-quadrant--fainted');
  }
  playerSprite.appendChild(battlePlatform('player'));
  playerSprite.appendChild(
    pokemonSprite(snap.player.speciesId, {
      alt: snap.player.name,
      back: true,
      className: 'battle-sprite',
    }),
  );
  scene.appendChild(playerSprite);

  const playerInfo = document.createElement('div');
  playerInfo.className = 'battle-quadrant battle-quadrant--info';
  playerInfo.appendChild(renderCombatantPanel(snap.player, 'player'));
  scene.appendChild(playerInfo);

  return scene;
}

/**
 * Classic party indicators (like the mainline games): a row of small
 * pokeball pips, one per opponent Pokémon — greyed out when fainted.
 * Hidden for single-Pokémon trainers (the games don't show pips there).
 */
function renderPartyPokes(party) {
  if (!Array.isArray(party) || party.length === 0) return null;
  const row = document.createElement('div');
  row.className = 'party-pokes';
  row.setAttribute('aria-label', `Opponent party: ${party.length} Pokémon`);
  for (const mon of party) {
    const ball = document.createElement('span');
    ball.className = 'party-pokes__ball';
    if (mon.fainted) {
      ball.classList.add('party-pokes__ball--fainted');
      ball.title = `${mon.name} — fainted`;
    } else {
      ball.title = mon.name;
    }
    row.appendChild(ball);
  }
  return row;
}

/**
 * Play the pending animation cues for this batch (sequentially, decorative).
 * Skipped entirely under prefers-reduced-motion (CSS doubles down with a
 * media query, but we avoid even queueing timers).
 */
function playCues(scene, s) {
  if (!s.battle || prefersReducedMotion()) return;
  if (s.cueBatch === lastPlayedBatch) return;
  lastPlayedBatch = s.cueBatch;

  const cues = s.pendingCues ?? [];
  // Sequential scheduling: each cue starts only after the previous one's
  // beat resolves, so a turn reads as attacker-then-defender (speed order
  // from the engine) instead of both sides animating at once.
  let offset = 0;
  cues.forEach((cue) => {
    const delay = offset;
    offset += cueSpanMs(cue);
    window.setTimeout(() => applyCueToScene(scene, cue), delay);
  });
}

/** Apply one cue's classes to a freshly rendered scene (sprite + camera). */
function applyCueToScene(scene, cue) {
  const quadrant = scene.querySelector(`.battle-quadrant[data-side="${cue.side}"]`);
  if (!quadrant) return;

  // Camera weight: hits/crits also shake the whole scene.
  const sceneCls = sceneCueClass(cue);
  if (sceneCls) {
    scene.classList.add(sceneCls);
    window.setTimeout(() => scene.classList.remove(sceneCls), 900);
  }

  const cls = cueClass(cue);
  quadrant.classList.add(...cls.split(' '));

  // Impact dust: a burst at the struck Pokémon's feet. Decorative only —
  // spawned and timer-reaped; the engine never waits on it. (applyCueToScene
  // itself only runs when motion is allowed, so this is gated for free.)
  if (cue.kind === 'hit' || cue.kind === 'crit') {
    spawnDustBurst(quadrant, cue.kind === 'crit');
  }
  // Cleanup by timer, not animationend: a cue can carry several animation
  // classes, and animationend fires per animation. 900ms covers the
  // longest cue with margin. Faint is exempt: its class holds `forwards`
  // (sprite stays faded until the scene re-renders).
  if (cue.kind !== 'faint') {
    window.setTimeout(() => {
      quadrant.classList.remove(...cls.split(' '));
    }, 900);
  }
}

/** Rocky battle platform for a sprite quadrant (see .battle-platform CSS). */
function battlePlatform(side) {
  const p = document.createElement('div');
  p.className = `battle-platform battle-platform--${side}`;
  p.setAttribute('aria-hidden', 'true');
  return p;
}

/** Spawn a short-lived dust burst on a quadrant (hit/crit feedback). */
function spawnDustBurst(quadrant, isCrit) {
  const count = isCrit ? 9 : 6;
  const side = quadrant.dataset.side; // 'opponent'… 'opponent' | 'player'
  for (let i = 0; i < count; i++) {
    const p = document.createElement('span');
    p.className = 'dust-particle';
    const spread = isCrit ? 1.4 : 1;
    p.style.setProperty('--dx', `${((Math.random() * 60 - 30) * spread).toFixed(0)}px`);
    p.style.setProperty('--dy', `${(-(18 + Math.random() * 44) * spread).toFixed(0)}px`);
    p.style.setProperty('--dur', `${(0.4 + Math.random() * 0.25).toFixed(2)}s`);
    // Anchor at the sprite's feet: the enemy sprite hugs the quadrant's
    // right edge, the player's the left (mirrors the ground shadows).
    if (side === 'opponent') p.style.right = '64px';
    else p.style.left = '64px';
    p.style.bottom = '18px';
    quadrant.appendChild(p);
    window.setTimeout(() => p.remove(), 800);
  }
}

/* -------------------- turn-timeline playback -------------------- */

/** The frame currently being displayed, or null when not playing back. */
function currentPlaybackFrame(s) {
  if (!playback || !s.timeline || playback.batch !== s.timeline.batch) return null;
  return s.timeline.frames[playback.index] ?? null;
}

/** Brief beat between the click and the first frame (registers the input). */
const PRE_BEAT_MS = 160;

/** Span a frame owns on screen: its own event's cue duration. */
function frameSpanMs(frame) {
  const cue = frame.event ? eventToCue(frame.event) : null;
  return cue ? cueSpanMs(cue) : 380; // message-only beats get a short slot
}

/**
 * Reveal a resolved turn frame-by-frame: the pre-turn state shows for a
 * brief beat, then each frame plays for ITS OWN span (so the lunge
 * completes before the reaction, the faint has room to breathe) and HP /
 * log lines land in engine order — one exchange at a time. When the
 * timeline resolves, the final controller state takes over.
 */
function schedulePlayback(timeline, el) {
  let t = PRE_BEAT_MS;
  timeline.frames.forEach((frame, i) => {
    if (i === 0) return; // frame 0 renders immediately with the kickoff
    // Frame i-1 owns the screen until now: accumulate ITS span. (Frame 0
    // is the pre-turn state — the PRE beat already covers its screen time.)
    if (i > 1) t += frameSpanMs(timeline.frames[i - 1]);
    window.setTimeout(() => {
      if (!playback || playback.batch !== timeline.batch) return; // superseded
      const cue = frame.event ? eventToCue(frame.event) : null;
      // Suppress the instant-hide class for THIS render only, so the faint
      // fade is visible; every later frame re-hides the sprite (no
      // redisplay between frames).
      if (cue?.kind === 'faint') faintCueSide = cue.side;
      playback.index = i;
      renderBattleArena(el);
      faintCueSide = null;
      // Apply this frame's animation cue to the freshly rendered scene.
      if (cue) {
        const scene = el.querySelector('.battle-scene');
        if (scene) applyCueToScene(scene, cue);
      }
    }, t);
  });
  // The last frame keeps the screen for its own span, plus a closing beat.
  const last = timeline.frames[timeline.frames.length - 1];
  window.setTimeout(() => {
    if (!playback || playback.batch !== timeline.batch) return;
    playback = null; // playback done → final state renders (controls return)
    renderBattleArena(el);
  }, t + frameSpanMs(last) + 300);
}

function renderCombatantPanel(c, side) {
  const panel = document.createElement('div');
  panel.className = `combatant-info combatant-info--${side}`;

  const row = document.createElement('div');
  row.className = 'combatant-info__head';
  const name = document.createElement('strong');
  name.textContent = c.name;
  row.appendChild(name);
  const lvl = document.createElement('span');
  lvl.className = 'data-mono';
  lvl.textContent = `Lv.${c.level}`;
  row.appendChild(lvl);
  if (c.status) {
    const badge = document.createElement('span');
    badge.className = 'status-badge';
    badge.textContent = STATUS_LABELS[c.status] ?? c.status.toUpperCase();
    row.appendChild(badge);
  }
  panel.appendChild(row);

  panel.appendChild(typeBadges(c.types));
  panel.appendChild(
    hpBar(c.hp, c.maxHp, { key: `combatant-${side}-${c.speciesId}` }),
  );

  const hpText = document.createElement('div');
  hpText.className = 'combatant-info__hp data-mono';
  hpText.textContent = `${c.hp} / ${c.maxHp} HP`;
  panel.appendChild(hpText);

  return panel;
}

function renderLog(messages) {
  const box = document.createElement('div');
  box.className = 'battle-message panel';
  box.setAttribute('aria-live', 'polite');
  const recent = messages.slice(-8);
  for (const line of recent) {
    const p = document.createElement('p');
    p.style.margin = '0 0 0.25rem';
    p.textContent = `▶ ${line}`;
    box.appendChild(p);
  }
  if (!recent.length) {
    const p = document.createElement('p');
    p.className = 'muted';
    p.style.margin = '0';
    p.textContent = 'The battle begins…';
    box.appendChild(p);
  }
  return box;
}

/* -------------------- moves grid + detail -------------------- */

function renderMoves(b) {
  const wrap = document.createElement('div');
  wrap.className = 'battle-controls';

  const grid = document.createElement('div');
  grid.className = 'move-grid-2x2';

  const detail = document.createElement('div');
  detail.className = 'move-detail panel';

  const moves = b.availableMoves();

  for (const m of moves) {
    const cell = document.createElement('div');
    cell.className = 'move-cell';

    const btn = document.createElement('button');
    btn.className = 'btn move-btn';
    btn.dataset.slug = m.slug;
    // Mainline-style type-tinted move buttons: only when the move's type
    // maps to one of the 17 Gen III type colors (typeless/Struggle moves
    // keep the neutral panel look).
    const typeKey = String(m.type ?? '').toLowerCase();
    if (GEN3_TYPES.includes(typeKey)) {
      btn.classList.add('move-btn--typed');
      btn.style.setProperty('--move-type', `var(--type-${typeKey})`);
    }
    if (m.pp <= 0) btn.disabled = true;

    const label = document.createElement('span');
    label.className = 'move-btn__label';
    label.textContent = m.name;

    const meta = document.createElement('span');
    meta.className = 'move-btn__meta data-mono';
    const typeSpan = document.createElement('span');
    typeSpan.textContent = m.type;
    const ppSpan = document.createElement('span');
    ppSpan.textContent = `PP ${m.pp}/${m.maxPp}`;
    meta.append(typeSpan, ppSpan);

    btn.append(label, meta);
    btn.addEventListener('click', () => {
      if (m.pp <= 0) return;
      controller.chooseMoveAction(m.index);
    });

    cell.addEventListener('mouseenter', () => renderMoveDetail(detail, m));
    cell.addEventListener('focusin', () => renderMoveDetail(detail, m));

    cell.appendChild(btn);
    grid.appendChild(cell);
  }

  // All PP gone? The engine forces Struggle — surface that clearly.
  if (moves.length && moves.every((m) => m.pp <= 0)) {
    const note = document.createElement('p');
    note.className = 'muted';
    note.textContent = 'No PP left — any action now triggers Struggle (with recoil).';
    wrap.appendChild(note);
  }

  wrap.appendChild(grid);
  wrap.appendChild(detail);
  if (moves.length) renderMoveDetail(detail, moves[0]);

  return wrap;
}

function renderMoveDetail(container, m) {
  container.innerHTML = '';
  const real = getMove(m.slug);
  if (!real) {
    const p = document.createElement('p');
    p.className = 'muted';
    p.textContent = 'Move data unavailable.';
    container.appendChild(p);
    return;
  }

  const title = document.createElement('h3');
  title.textContent = real.name;
  container.appendChild(title);

  const badges = document.createElement('div');
  badges.className = 'type-badges';
  const typeLower = real.type.toLowerCase();
  const badge = document.createElement('span');
  badge.className = 'type-badge';
  badge.style.backgroundColor = `var(--type-${typeLower})`;
  badge.textContent = real.type;
  badges.appendChild(badge);
  const cat = document.createElement('span');
  cat.className = 'type-badge';
  cat.style.backgroundColor = 'var(--color-panel-border)';
  cat.textContent = real.category ?? 'Status';
  badges.appendChild(cat);
  container.appendChild(badges);

  const stats = document.createElement('table');
  stats.className = 'move-detail__stats data-mono';
  const rows = [
    ['PP', `${m.pp}/${m.maxPp}`],
    ['Power', typeof real.basePower === 'number' && real.basePower > 0 ? String(real.basePower) : '—'],
    ['Accuracy', real.accuracy === 'always' ? '✓' : typeof real.accuracy === 'number' ? `${real.accuracy}%` : '—'],
    ['Priority', String(real.priority ?? 0)],
  ];
  for (const [label, value] of rows) {
    const tr = document.createElement('tr');
    const th = document.createElement('th');
    th.scope = 'row';
    th.textContent = label;
    const td = document.createElement('td');
    td.textContent = value;
    tr.append(th, td);
    stats.appendChild(tr);
  }
  container.appendChild(stats);
}

/* -------------------- Switch / Bag panels -------------------- */

function renderActionPanels(b) {
  const wrap = document.createElement('div');
  wrap.className = 'battle-actions';

  // Switch panel (hidden until toggled).
  const switchBox = document.createElement('div');
  switchBox.className = 'panel';
  switchBox.hidden = true;
  const switchLabel = document.createElement('p');
  switchLabel.className = 'form__label';
  switchLabel.textContent = 'Switch to — uses your turn:';
  switchBox.appendChild(switchLabel);
  switchBox.appendChild(
    renderPartyPicker((index) => controller.chooseSwitchAction(index), {
      battle: b,
      excludeActive: true,
    }),
  );
  wrap.appendChild(switchBox);

  // Bag panel (hidden until toggled).
  const bagBox = document.createElement('div');
  bagBox.className = 'panel';
  bagBox.hidden = true;
  const bagLabel = document.createElement('p');
  bagLabel.className = 'form__label';
  bagLabel.textContent = 'Bag — using an item uses your turn and applies to your active Pokémon:';
  bagBox.appendChild(bagLabel);
  bagBox.appendChild(renderBag((slug, moveIndex) => controller.useItemAction(slug, moveIndex), b));
  wrap.appendChild(bagBox);

  // Toggle buttons.
  const switchBtn = document.createElement('button');
  switchBtn.className = 'btn';
  switchBtn.textContent = 'Switch';
  switchBtn.addEventListener('click', () => {
    switchBox.hidden = !switchBox.hidden;
    if (!switchBox.hidden) bagBox.hidden = true;
  });

  const inv = b.inventory ?? {};
  const totalItems = Object.values(inv).reduce((a, n) => a + n, 0);
  const bagBtn = document.createElement('button');
  bagBtn.className = 'btn';
  bagBtn.textContent = `Bag (${totalItems} item${totalItems === 1 ? '' : 's'})`;
  bagBtn.addEventListener('click', () => {
    bagBox.hidden = !bagBox.hidden;
    if (!bagBox.hidden) switchBox.hidden = true;
  });

  const resultsBtn = document.createElement('button');
  resultsBtn.className = 'btn btn--danger';
  resultsBtn.textContent = 'Abandon challenge';
  resultsBtn.addEventListener('click', () => {
    controller = null;
    controllerFor = null;
    navigate(ROUTES.PROJECT_RESULTS);
  });

  wrap.append(switchBtn, bagBtn, resultsBtn);
  return wrap;
}

/**
 * Party picker list.
 * @param {(index:number) => void} onPick
 * @param {object} opts
 * @param {object} opts.battle - live Battle (to find the active mon)
 * @param {boolean} opts.excludeActive - hide the currently active mon
 */
function renderPartyPicker(onPick, opts = {}) {
  const team = getChallenge().team;
  const activeIndex = opts.battle
    ? team.indexOf(opts.battle.activePlayer)
    : -1;

  const list = document.createElement('div');
  list.className = 'party-list';

  team.forEach((mon, index) => {
    const row = document.createElement('button');
    row.className = 'party-row';

    const unavailable = mon.fainted || (opts.excludeActive && index === activeIndex);
    if (unavailable) row.disabled = true;
    if (mon.fainted) row.classList.add('party-row--fainted');

    const img = pokemonSprite(mon.speciesId, { alt: mon.name, className: 'party-row__sprite' });
    row.appendChild(img);

    const info = document.createElement('div');
    info.className = 'party-row__info';
    const nameRow = document.createElement('div');
    const strong = document.createElement('strong');
    strong.textContent = mon.name;
    nameRow.appendChild(strong);
    if (mon.status) {
      const badge = document.createElement('span');
      badge.className = 'status-badge';
      badge.textContent = STATUS_LABELS[mon.status] ?? mon.status.toUpperCase();
      nameRow.appendChild(badge);
    }
    info.appendChild(nameRow);
    info.appendChild(hpBar(mon.hp, mon.maxHp, { key: `party-${mon.speciesId}` }));
    const hp = document.createElement('span');
    hp.className = 'data-mono muted';
    hp.style.fontSize = '0.75rem';
    hp.textContent = mon.fainted ? 'Fainted' : `${mon.hp}/${mon.maxHp} HP · Lv.${mon.level}`;
    info.appendChild(hp);
    row.appendChild(info);

    if (!unavailable) row.addEventListener('click', () => onPick(index));
    list.appendChild(row);
  });

  return list;
}

function renderBag(onUse, b) {
  const inv = b.inventory ?? {};
  const list = document.createElement('div');
  list.className = 'bag-list';

  const entries = Object.entries(inv).filter(([, qty]) => qty > 0);
  if (!entries.length) {
    const p = document.createElement('p');
    p.className = 'muted';
    p.textContent = 'The bag is empty.';
    list.appendChild(p);
    return list;
  }

  for (const [slug, qty] of entries) {
    const display = itemDisplay(slug);
    const row = document.createElement('div');
    row.className = 'bag-row';

    if (display) {
      const img = document.createElement('img');
      img.className = 'bag-row__sprite';
      img.src = display.spriteUrl;
      img.alt = display.name;
      img.loading = 'lazy';
      img.addEventListener('error', () => {
        img.src = display.fallbackUrl;
      }, { once: true });
      row.appendChild(img);
    }

    const info = document.createElement('div');
    info.className = 'bag-row__info';
    const strong = document.createElement('strong');
    strong.textContent = `${display?.name ?? slug} ×${qty}`;
    info.appendChild(strong);
    const desc = document.createElement('p');
    desc.className = 'muted';
    desc.style.margin = '0.15rem 0 0';
    desc.style.fontSize = '0.8rem';
    desc.textContent = display?.description ?? '';
    info.appendChild(desc);
    row.appendChild(info);

    const useBtn = document.createElement('button');
    useBtn.className = 'btn';
    useBtn.textContent = 'Use';
    useBtn.addEventListener('click', () => {
      if (slug === 'ether') {
        // Ether needs a move choice — inline picker, no window.prompt().
        openEtherPicker(row, b, onUse);
        return;
      }
      onUse(slug);
    });
    row.appendChild(useBtn);

    list.appendChild(row);
  }

  return list;
}

/** Inline move picker for the Ether (replaces the old prompt() flow). */
function openEtherPicker(row, b, onUse) {
  // Clear any previous picker in this row.
  row.querySelectorAll('.ether-picker').forEach((n) => n.remove());

  const picker = document.createElement('div');
  picker.className = 'ether-picker';

  const label = document.createElement('p');
  label.className = 'form__label';
  label.style.margin = '0.4rem 0 0.2rem';
  label.textContent = 'Restore PP of which move?';
  picker.appendChild(label);

  b.activePlayer.moves.forEach((slot, i) => {
    const btn = document.createElement('button');
    btn.className = 'btn';
    btn.style.margin = '0.15rem 0.25rem 0 0';
    btn.textContent = `${getMove(slot.slug)?.name ?? slot.slug} (${slot.pp}/${slot.maxPp})`;
    btn.addEventListener('click', () => onUse('ether', i));
    picker.appendChild(btn);
  });

  const cancel = document.createElement('button');
  cancel.className = 'btn btn--danger';
  cancel.style.margin = '0.15rem 0 0 0';
  cancel.textContent = 'Cancel';
  cancel.addEventListener('click', () => picker.remove());
  picker.appendChild(cancel);

  row.appendChild(picker);
}

/* -------------------- phase: intermission -------------------- */

function renderIntermission(s) {
  const wrap = document.createElement('div');
  wrap.className = 'intermission';

  wrap.appendChild(
    notice(
      'Encounter cleared! Your team keeps its HP, PP, and status conditions — items are the only recovery.',
      'success',
    ),
  );

  const grid = document.createElement('div');
  grid.className = 'intermission-grid';

  /* ---------- left panel: party condition ---------- */
  const partyPanel = document.createElement('div');
  partyPanel.className = 'panel intermission-panel';

  const h = document.createElement('h2');
  h.textContent = 'Tend to your team';
  partyPanel.appendChild(h);

  const p = document.createElement('p');
  p.className = 'muted';
  p.textContent =
    'Condition carries into the next battle — HP, PP, and statuses persist (spec §2.4).';
  partyPanel.appendChild(p);

  const hint = document.createElement('p');
  hint.className = 'muted';
  hint.style.fontSize = '0.8rem';
  hint.textContent =
    'The arrows set deployment order — the first healthy Pokémon leads the next battle.';
  partyPanel.appendChild(hint);

  const statusList = document.createElement('div');
  statusList.className = 'party-list';
  s.challenge.team.forEach((mon, i) => {
    const row = document.createElement('div');
    row.className = 'party-row party-row--static';
    if (mon.fainted) row.classList.add('party-row--fainted');

    const img = pokemonSprite(mon.speciesId, { alt: mon.name, className: 'party-row__sprite' });
    row.appendChild(img);

    const info = document.createElement('div');
    info.className = 'party-row__info';

    const nameRow = document.createElement('div');
    const strong = document.createElement('strong');
    strong.textContent = mon.name;
    nameRow.appendChild(strong);
    if (mon.status) {
      const badge = document.createElement('span');
      badge.className = 'status-badge';
      badge.textContent = STATUS_LABELS[mon.status] ?? mon.status.toUpperCase();
      nameRow.appendChild(badge);
    }
    nameRow.appendChild(typeBadges(mon.types));
    info.appendChild(nameRow);

    info.appendChild(hpBar(mon.hp, mon.maxHp, { key: `intermission-${mon.speciesId}` }));

    const ppNow = mon.moves.reduce((sum, m) => sum + m.pp, 0);
    const ppMax = mon.moves.reduce((sum, m) => sum + m.maxPp, 0);
    const hp = document.createElement('span');
    hp.className = 'data-mono muted';
    hp.style.fontSize = '0.75rem';
    hp.textContent = mon.fainted
      ? 'Fainted'
      : `${mon.hp}/${mon.maxHp} HP · ${ppNow}/${ppMax} PP`;
    info.appendChild(hp);

    row.appendChild(info);

    // Deployment-order controls: the next battle's lead is the first
    // healthy mon in this order (controller.reorderTeam guards the phase).
    const controls = document.createElement('div');
    controls.className = 'party-reorder';
    const up = document.createElement('button');
    up.className = 'btn btn--small party-reorder__btn';
    up.textContent = '▲';
    up.title = `Move ${mon.name} up in deployment order`;
    up.setAttribute('aria-label', up.title);
    up.disabled = i === 0;
    up.addEventListener('click', () => controller.reorderTeam(i, i - 1));
    const down = document.createElement('button');
    down.className = 'btn btn--small party-reorder__btn';
    down.textContent = '▼';
    down.title = `Move ${mon.name} down in deployment order`;
    down.setAttribute('aria-label', down.title);
    down.disabled = i === s.challenge.team.length - 1;
    down.addEventListener('click', () => controller.reorderTeam(i, i + 1));
    controls.append(up, down);
    row.appendChild(controls);

    statusList.appendChild(row);
  });
  partyPanel.appendChild(statusList);
  grid.appendChild(partyPanel);

  /* ---------- right panel: recovery bag ---------- */
  const bagPanel = document.createElement('div');
  bagPanel.className = 'panel intermission-panel';

  const h2 = document.createElement('h2');
  h2.textContent = 'Recovery bag';
  bagPanel.appendChild(h2);

  const p2 = document.createElement('p');
  p2.className = 'muted';
  p2.textContent = 'Fixed allotment for the whole route — no refills (spec §2.5).';
  bagPanel.appendChild(p2);

  // Stock chips: icon + name + count at a glance.
  const stock = document.createElement('div');
  stock.className = 'bag-stock';
  for (const [slug, qty] of Object.entries(s.challenge.inventory)) {
    if (qty <= 0) continue;
    const display = itemDisplay(slug);
    const chip = document.createElement('span');
    chip.className = 'bag-stock__chip';
    chip.title = display?.description ?? '';
    if (display) {
      const chipImg = document.createElement('img');
      chipImg.src = display.spriteUrl;
      chipImg.alt = display.name;
      chipImg.loading = 'lazy';
      chipImg.addEventListener(
        'error',
        () => {
          chipImg.src = display.fallbackUrl;
        },
        { once: true },
      );
      chip.appendChild(chipImg);
    }
    chip.appendChild(document.createTextNode(`${display?.name ?? slug} ×${qty}`));
    stock.appendChild(chip);
  }
  bagPanel.appendChild(stock);

  // Concrete uses: item icon → target mon sprite, both carrying sprites.
  const useList = document.createElement('div');
  useList.className = 'bag-list';
  let offered = 0;
  for (const [slug, qty] of Object.entries(s.challenge.inventory)) {
    if (qty <= 0) continue;
    const display = itemDisplay(slug);
    s.challenge.team.forEach((mon, i) => {
      if (mon.fainted) return;
      if ((slug === 'potion' || slug === 'superpotion') && mon.hp >= mon.maxHp) return;
      if (slug === 'fullheal' && !mon.status) return;
      offered++;

      const row = document.createElement('div');
      row.className = 'bag-row bag-row--use';

      if (display) {
        const itemImg = document.createElement('img');
        itemImg.className = 'bag-row__sprite';
        itemImg.src = display.spriteUrl;
        itemImg.alt = display.name;
        itemImg.loading = 'lazy';
        itemImg.addEventListener(
          'error',
          () => {
            itemImg.src = display.fallbackUrl;
          },
          { once: true },
        );
        row.appendChild(itemImg);
      }

      const monImg = pokemonSprite(mon.speciesId, {
        alt: mon.name,
        className: 'bag-row__sprite bag-row__sprite--mon',
      });
      row.appendChild(monImg);

      const info = document.createElement('div');
      info.className = 'bag-row__info';
      const line1 = document.createElement('strong');
      line1.textContent = `${display?.name ?? slug} → ${mon.name}`;
      info.appendChild(line1);
      const line2 = document.createElement('small');
      line2.className = 'muted';
      const statusLabel = mon.status
        ? ` · ${STATUS_LABELS[mon.status] ?? mon.status.toUpperCase()}`
        : '';
      line2.textContent = `${mon.hp}/${mon.maxHp} HP${statusLabel}`;
      info.appendChild(line2);
      row.appendChild(info);

      const btn = document.createElement('button');
      btn.className = 'btn btn--small';
      btn.textContent = 'Use';
      btn.addEventListener('click', () => controller.healBetweenEncounters(slug, i));
      row.appendChild(btn);

      useList.appendChild(row);
    });
  }
  if (!offered) {
    const p3 = document.createElement('p');
    p3.className = 'muted';
    p3.textContent = 'No item uses right now — your team is in good shape.';
    useList.appendChild(p3);
  }
  bagPanel.appendChild(useList);
  grid.appendChild(bagPanel);

  wrap.appendChild(grid);

  // Route continues.
  const next = document.createElement('button');
  next.className = 'btn btn--primary intermission-next';
  next.textContent = 'Face the next trainer →';
  next.addEventListener('click', () => controller.continueRoute());
  wrap.appendChild(next);

  return wrap;
}

/* -------------------- phase: challenge over -------------------- */

function renderChallengeOver(s) {
  const wrap = document.createElement('div');
  const won = s.challenge.phase === 'won';

  wrap.appendChild(
    notice(
      won
        ? 'Gym Challenge complete! The Boulder Badge is yours.'
        : 'The challenge ends here — for now. Regroup and try a new route.',
      won ? 'success' : 'warning',
    ),
  );

  const panel = document.createElement('div');
  panel.className = 'panel';

  // Victory moment: the earned badge, front and center.
  if (won) {
    const gym = getGymConfig(s.challenge.gymId);
    if (gym) {
      const badgeWrap = document.createElement('div');
      badgeWrap.className = 'results-badge results-badge--inline';
      badgeWrap.appendChild(gymBadgeArt(gym.gym.badge));
      const cap = document.createElement('p');
      cap.className = 'results-badge__caption';
      cap.textContent = `${gym.gym.badge} earned — challenge complete.`;
      badgeWrap.appendChild(cap);
      panel.appendChild(badgeWrap);
    }
  }

  const summary = document.createElement('ul');
  for (const r of s.challenge.results) {
    const li = document.createElement('li');
    li.textContent = `${r.trainer}: ${r.won ? 'defeated' : '— defeat'}`;
    summary.appendChild(li);
  }
  panel.appendChild(summary);

  const resultsBtn = document.createElement('button');
  resultsBtn.className = 'btn btn--primary';
  resultsBtn.textContent = 'See full Results';
  resultsBtn.addEventListener('click', () => {
    controller = null;
    controllerFor = null;
    navigate(ROUTES.PROJECT_RESULTS);
  });
  panel.appendChild(resultsBtn);

  wrap.appendChild(panel);
  return wrap;
}