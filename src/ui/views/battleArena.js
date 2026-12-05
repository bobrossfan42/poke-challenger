/**
 * Battle Arena view — classic battle-scene layout.
 *
 * Layout (inspired by the original Pokémon games and PokeRogue's clear
 * presentation — original implementation, no copied assets):
 *
 *   +------------------------+----------------------+
 *   | opponent info panel    | opponent sprite      |
 *   +------------------------+----------------------+
 *   | player sprite (back)   | player info panel    |
 *   +------------------------+----------------------+
 *   | message / battle log                (full width)
 *   +----------------------------------+-------------+
 *   | moves 2x2 grid                  | move detail |
 *   +----------------------------------+-------------+
 *
 * Phase 1–2: presentation only, driven by mock data. Phase 3 connects the
 * engine; no battle calculations live in the UI.
 */

import { MOCK_BATTLE } from '../../data/mock.js';
import { typeBadges } from '../../components/typeBadge.js';
import { hpBar } from '../../components/hpBar.js';
import { notice } from '../../components/notice.js';
import { pokemonSprite } from '../../data/sprites.js';
import { navigate, ROUTES } from '../router.js';
import { GEN3_TYPES } from '../../components/typeBadge.js';

/** Gen III move table (Phase 2 dataset) for the move detail panel. */
import gen3Moves from '../../data/gen3/gen3-moves.json';

function findMove(slug) {
  return gen3Moves.moves.find((m) => m.slug === slug);
}

export function renderBattleArena(el) {
  el.innerHTML = '';

  const heading = document.createElement('div');
  heading.className = 'page-heading';
  heading.innerHTML = `
    <h1>Battle Arena</h1>
    <p>Encounter 1 of 6 — Gym Trainer battle. Layout preview; the battle
    engine arrives in Phase 3.</p>
  `;
  el.appendChild(heading);

  el.appendChild(notice('Moves are disabled — no battle calculations run in the UI by design.', 'info'));

  el.appendChild(renderScene());
  el.appendChild(renderMessageBox());
  el.appendChild(renderControls());
}

/* ---------------- Battle scene: 2x2 field quadrants ---------------- */

function renderScene() {
  const scene = document.createElement('div');
  scene.className = 'battle-scene panel';

  // Quadrant 1: opponent info panel (top-left)
  const oppInfo = document.createElement('div');
  oppInfo.className = 'battle-quadrant battle-quadrant--info';
  oppInfo.appendChild(renderInfoPanel(MOCK_BATTLE.opponent, 'opponent'));
  scene.appendChild(oppInfo);

  // Quadrant 2: opponent sprite (top-right)
  const oppSprite = document.createElement('div');
  oppSprite.className = 'battle-quadrant battle-quadrant--sprite battle-quadrant--enemy';
  oppSprite.appendChild(
    pokemonSprite(dexIdFromName(MOCK_BATTLE.opponent.name), {
      alt: MOCK_BATTLE.opponent.name,
      className: 'battle-sprite',
    }),
  );
  scene.appendChild(oppSprite);

  // Quadrant 3: player sprite, back view (bottom-left)
  const playerSprite = document.createElement('div');
  playerSprite.className = 'battle-quadrant battle-quadrant--sprite battle-quadrant--player';
  playerSprite.appendChild(
    pokemonSprite(dexIdFromName(MOCK_BATTLE.player.name), {
      alt: MOCK_BATTLE.player.name,
      back: true,
      className: 'battle-sprite',
    }),
  );
  scene.appendChild(playerSprite);

  // Quadrant 4: player info panel (bottom-right)
  const playerInfo = document.createElement('div');
  playerInfo.className = 'battle-quadrant battle-quadrant--info';
  playerInfo.appendChild(renderInfoPanel(MOCK_BATTLE.player, 'player'));
  scene.appendChild(playerInfo);

  return scene;
}

/** Map a display name to its dex number for sprite lookup (mock data only). */
function dexIdFromName(name) {
  const map = { Charizard: 6, Onix: 95 };
  return map[name] ?? 1;
}

function renderInfoPanel(data, side) {
  const panel = document.createElement('div');
  panel.className = `combatant-info combatant-info--${side}`;

  const row = document.createElement('div');
  row.className = 'combatant-info__head';

  const name = document.createElement('strong');
  name.textContent = side === 'opponent' ? `${data.trainer ?? ''} ${data.name}`.trim() : data.name;
  row.appendChild(name);

  const lvl = document.createElement('span');
  lvl.className = 'data-mono';
  lvl.textContent = `Lv.${data.level}`;
  row.appendChild(lvl);

  panel.appendChild(row);
  panel.appendChild(typeBadges(data.types));
  panel.appendChild(hpBar(data.hp, data.maxHp));

  const hpText = document.createElement('div');
  hpText.className = 'combatant-info__hp data-mono';
  hpText.textContent = `${data.hp} / ${data.maxHp} HP`;
  panel.appendChild(hpText);

  return panel;
}

/* ---------------- Message box (original-games text box role) ---------------- */

function renderMessageBox() {
  const box = document.createElement('div');
  box.className = 'battle-message panel';
  box.setAttribute('aria-live', 'polite');
  for (const line of MOCK_BATTLE.log) {
    const p = document.createElement('p');
    p.style.margin = '0 0 0.25rem';
    p.textContent = `▶ ${line}`;
    box.appendChild(p);
  }
  return box;
}

/* ---------------- Controls: 2x2 move grid + detail panel ---------------- */

function renderControls() {
  const wrap = document.createElement('div');
  wrap.className = 'battle-controls';

  const grid = document.createElement('div');
  grid.className = 'move-grid-2x2';

  const detail = document.createElement('div');
  detail.className = 'move-detail panel';

  let buttons = [];

  function selectMove(move) {
    buttons.forEach((b) => b.classList.toggle('move-btn--selected', b.dataset.slug === move.slug));
    renderMoveDetail(detail, move);
  }

  for (const mockMove of MOCK_BATTLE.player.moves) {
    const real = findMove(slugify(mockMove.name));

    // Wrapper owns the hover/focus listeners: disabled buttons don't fire
    // mouse events reliably across browsers.
    const cell = document.createElement('div');
    cell.className = 'move-cell';

    const btn = document.createElement('button');
    btn.className = 'btn move-btn';
    btn.dataset.slug = realSlug(mockMove.name, real);
    btn.disabled = true;

    const label = document.createElement('span');
    label.className = 'move-btn__label';
    label.textContent = mockMove.name;

    const meta = document.createElement('span');
    meta.className = 'move-btn__meta data-mono';
    meta.innerHTML = `<span>${mockMove.type}</span><span>PP ${mockMove.pp}/${mockMove.maxPp}</span>`;

    btn.append(label, meta);

    const preview = () => {
      if (real) renderMoveDetail(detail, real, mockMove);
    };
    cell.addEventListener('mouseenter', preview);
    cell.addEventListener('focusin', preview);

    cell.appendChild(btn);
    grid.appendChild(cell);
    buttons.push(btn);
  }

  wrap.appendChild(grid);
  wrap.appendChild(detail);

  // Default: show the first move.
  const first = MOCK_BATTLE.player.moves[0];
  renderMoveDetail(detail, findMove(slugify(first.name)), first);

  const actions = document.createElement('div');
  actions.className = 'battle-actions';

  const switchBtn = document.createElement('button');
  switchBtn.className = 'btn';
  switchBtn.textContent = 'Switch';
  switchBtn.disabled = true;
  actions.appendChild(switchBtn);

  const bagBtn = document.createElement('button');
  bagBtn.className = 'btn';
  bagBtn.textContent = `Bag (${2} items)`;
  bagBtn.disabled = true;
  actions.appendChild(bagBtn);

  const resultsBtn = document.createElement('button');
  resultsBtn.className = 'btn btn--danger';
  resultsBtn.textContent = 'Skip preview → Results';
  resultsBtn.addEventListener('click', () => navigate(ROUTES.PROJECT_RESULTS));
  actions.appendChild(resultsBtn);

  wrap.appendChild(actions);
  return wrap;
}

function slugify(name) {
  return name.toLowerCase().replace(/[^a-z0-9]/g, '');
}

function realSlug(name, real) {
  return real?.slug ?? slugify(name);
}

function renderMoveDetail(container, real, mockMove) {
  container.innerHTML = '';

  if (!real) {
    const p = document.createElement('p');
    p.className = 'muted';
    p.textContent = 'Move data pending (Phase 2 dataset covers all Gen III moves).';
    container.appendChild(p);
    return;
  }

  const title = document.createElement('h3');
  title.textContent =
    mockMove?.name ?? real.slug[0].toUpperCase() + real.slug.slice(1);
  container.appendChild(title);

  const badges = document.createElement('div');
  badges.className = 'type-badges';
  const typeLower = real.type.toLowerCase();
  if (GEN3_TYPES.includes(typeLower)) {
    const badge = document.createElement('span');
    badge.className = 'type-badge';
    badge.style.backgroundColor = `var(--type-${typeLower})`;
    badge.textContent = real.type;
    badges.appendChild(badge);
  }
  const cat = document.createElement('span');
  cat.className = 'type-badge';
  cat.style.backgroundColor = 'var(--color-panel-border)';
  cat.textContent = real.category ?? 'Status';
  badges.appendChild(cat);
  container.appendChild(badges);

  const stats = document.createElement('table');
  stats.className = 'move-detail__stats data-mono';
  const rows = [
    ['PP', mockMove ? `${mockMove.pp}/${mockMove.maxPp}` : String(real.pp)],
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

  // Fixed-height slot so the panel never changes size between moves —
  // only the text inside changes.
  const note = document.createElement('p');
  note.className = 'move-detail__note muted';
  const sec = real.secondary;
  if (sec) {
    const parts = [];
    if (sec.chance) parts.push(`${sec.chance}%`);
    if (sec.status) parts.push(sec.status);
    if (sec.boosts) parts.push('stat change');
    if (parts.length) {
      note.textContent = `Secondary: ${parts.join(', ')} (implemented in Phase 3).`;
    }
  } else if (real.fixedDamage) {
    note.textContent = 'Deals fixed damage (implemented in Phase 3).';
  }
  container.appendChild(note);
}