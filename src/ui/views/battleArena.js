/**
 * Battle Arena view — presentation mockup of the battle interface.
 *
 * Phase 1: static layout using placeholder battle data. The real arena
 * is driven by the engine (Phase 3) and Gym Challenge state (Phase 4);
 * no battle logic lives in the UI.
 */

import { MOCK_BATTLE } from '../../data/mock.js';
import { typeBadges } from '../../components/typeBadge.js';
import { hpBar } from '../../components/hpBar.js';
import { notice } from '../../components/notice.js';
import { navigate, ROUTES } from '../router.js';

export function renderBattleArena(el) {
  el.innerHTML = '';

  const heading = document.createElement('div');
  heading.className = 'page-heading';
  heading.innerHTML = `
    <h1>Battle Arena</h1>
    <p>Encounter 1 of 6 — Gym Trainer battle. This is a layout preview;
    the battle engine arrives in Phase 3.</p>
  `;
  el.appendChild(heading);

  el.appendChild(notice('Moves are disabled — no battle calculations run in the UI by design.', 'info'));

  el.appendChild(renderField());
  el.appendChild(renderLog());
  el.appendChild(renderMoveControls());
}

function renderField() {
  const field = document.createElement('div');
  field.className = 'battle-field';

  field.appendChild(renderCombatant(MOCK_BATTLE.player, 'player'));
  field.appendChild(renderCombatant(MOCK_BATTLE.opponent, 'opponent'));
  return field;
}

function renderCombatant(data, side) {
  const panel = document.createElement('div');
  panel.className = `panel battle-combatant battle-combatant--${side}`;

  const img = document.createElement('img');
  img.className = 'battle-combatant__sprite';
  img.src = data.sprite;
  img.alt = data.name;
  panel.appendChild(img);

  const title = document.createElement('h3');
  title.textContent = side === 'opponent' ? `${data.trainer} — ${data.name}` : data.name;
  panel.appendChild(title);

  panel.appendChild(typeBadges(data.types));

  const lvl = document.createElement('p');
  lvl.className = 'data-mono muted';
  lvl.style.fontSize = '0.8rem';
  lvl.textContent = `Lv. ${data.level}`;
  panel.appendChild(lvl);

  panel.appendChild(hpBar(data.hp, data.maxHp));

  const hpText = document.createElement('p');
  hpText.className = 'data-mono';
  hpText.style.fontSize = '0.8rem';
  hpText.textContent = `${data.hp} / ${data.maxHp} HP`;
  panel.appendChild(hpText);

  return panel;
}

function renderLog() {
  const log = document.createElement('div');
  log.className = 'battle-log';
  log.setAttribute('aria-live', 'polite');
  for (const line of MOCK_BATTLE.log) {
    const p = document.createElement('p');
    p.style.margin = '0 0 0.25rem';
    p.textContent = `> ${line}`;
    log.appendChild(p);
  }
  return log;
}

function renderMoveControls() {
  const wrap = document.createElement('div');
  wrap.className = 'panel';
  wrap.style.marginTop = '1rem';

  const h2 = document.createElement('h2');
  h2.textContent = 'Moves';
  wrap.appendChild(h2);

  const grid = document.createElement('div');
  grid.className = 'move-grid';

  for (const move of MOCK_BATTLE.player.moves) {
    const btn = document.createElement('button');
    btn.className = 'btn move-btn';
    btn.disabled = true;
    btn.innerHTML = `
      <span>${move.name}</span>
      <span class="move-btn__meta">
        <span>${move.type}</span>
        <span>PP ${move.pp}/${move.maxPp}</span>
      </span>
    `;
    grid.appendChild(btn);
  }
  wrap.appendChild(grid);

  const actions = document.createElement('div');
  actions.className = 'form__actions';
  actions.style.marginTop = '1rem';

  const switchBtn = document.createElement('button');
  switchBtn.className = 'btn';
  switchBtn.textContent = 'Switch';
  switchBtn.disabled = true;
  actions.appendChild(switchBtn);

  const itemBtn = document.createElement('button');
  itemBtn.className = 'btn';
  itemBtn.textContent = 'Bag (2 items)';
  itemBtn.disabled = true;
  actions.appendChild(itemBtn);

  const runBtn = document.createElement('button');
  runBtn.className = 'btn btn--danger';
  runBtn.textContent = 'Skip preview → Results';
  runBtn.addEventListener('click', () => navigate(ROUTES.PROJECT_RESULTS));
  actions.appendChild(runBtn);

  wrap.appendChild(actions);
  return wrap;
}