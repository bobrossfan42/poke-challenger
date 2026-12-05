/**
 * Team Preparation view — select exactly 3 Pokémon from the pool and
 * choose recovery items. Pool/items are Phase 1 placeholders; the
 * selection flow (3-of-N + item picks) mirrors the final design.
 */

import { MOCK_POOL, MOCK_ITEMS } from '../../data/mock.js';
import { typeBadges } from '../../components/typeBadge.js';
import { notice } from '../../components/notice.js';
import { navigate, ROUTES } from '../router.js';

// Mock selection state — persists while navigating views within this tab.
// Phase 4 replaces this with real Gym Challenge state (src/state/challenge.js).
const selection = new Set();

export function renderPreparation(el) {
  el.innerHTML = '';

  const heading = document.createElement('div');
  heading.className = 'page-heading';
  heading.innerHTML = `
    <h1>Team Preparation</h1>
    <p>Select exactly three Pokémon for the Pewter City Gym Challenge.
    Levels, stats and movesets are preconfigured. Your team, HP, PP, status
    conditions and items all persist across the whole challenge.</p>
  `;
  el.appendChild(heading);

  el.appendChild(renderTeamSlots(el));

  el.appendChild(notice('Pool, levels and items are placeholders until Phase 2 (data) and Phase 4 (challenge system).', 'warning'));

  el.appendChild(renderItemPicker());

  const h2 = document.createElement('h2');
  h2.textContent = 'Available Pokémon';
  el.appendChild(h2);

  const grid = document.createElement('div');
  grid.className = 'card-grid';
  for (const mon of MOCK_POOL) grid.appendChild(renderPoolCard(mon));
  el.appendChild(grid);

  el.appendChild(renderActionBar());
}

function renderTeamSlots() {
  const wrap = document.createElement('div');
  const label = document.createElement('p');
  label.className = 'form__label';
  label.textContent = `Your team (${selection.size}/3)`;
  wrap.appendChild(label);

  const row = document.createElement('div');
  row.className = 'slot-row';
  row.id = 'team-slots';

  for (let i = 0; i < 3; i++) {
    const slot = document.createElement('div');
    slot.className = 'team-slot';
    slot.textContent = `Slot ${i + 1}`;
    slot.dataset.index = String(i);
    row.appendChild(slot);
  }
  wrap.appendChild(row);
  syncTeamSlots();
  return wrap;
}

function renderItemPicker() {
  const wrap = document.createElement('div');
  wrap.className = 'panel';
  wrap.style.marginBottom = '1.5rem';

  const h2 = document.createElement('h2');
  h2.textContent = 'Recovery items';
  wrap.appendChild(h2);

  const row = document.createElement('div');
  row.className = 'slot-row';
  for (const item of MOCK_ITEMS) {
    const chip = document.createElement('div');
    chip.className = 'team-slot team-slot--filled';
    chip.innerHTML = `<strong>${item.name}</strong><span class="muted">×${item.count}</span>`;
    chip.title = item.description;
    row.appendChild(chip);
  }
  wrap.appendChild(row);

  const note = document.createElement('p');
  note.className = 'muted';
  note.style.fontSize = '0.85rem';
  note.textContent =
    'Item selection rules (how many you may carry) are open for balancing in Phase 4. Effects follow Generation III rules.';
  wrap.appendChild(note);
  return wrap;
}

function renderPoolCard(mon) {
  const card = document.createElement('article');
  card.className = 'card card--selectable';
  card.dataset.pokemonId = String(mon.id);

  const img = document.createElement('img');
  img.className = 'card__sprite';
  img.src = mon.sprite;
  img.alt = mon.name;
  img.loading = 'lazy';
  card.appendChild(img);

  const name = document.createElement('h3');
  name.textContent = `#${String(mon.id).padStart(3, '0')} ${mon.name}`;
  card.appendChild(name);

  card.appendChild(typeBadges(mon.types));

  const lvl = document.createElement('p');
  lvl.className = 'data-mono muted';
  lvl.style.fontSize = '0.8rem';
  lvl.textContent = `Lv. ${mon.level}`;
  card.appendChild(lvl);

  const footer = document.createElement('div');
  footer.className = 'card__footer';
  const tag = document.createElement('span');
  tag.className = 'muted';
  tag.dataset.role = 'select-tag';
  tag.textContent = selection.has(mon.id) ? 'Selected ✓' : 'Click to select';
  footer.appendChild(tag);
  card.appendChild(footer);

  card.addEventListener('click', () => {
    if (selection.has(mon.id)) {
      selection.delete(mon.id);
    } else if (selection.size < 3) {
      selection.add(mon.id);
    }
    refreshSelectionUI();
  });

  if (selection.has(mon.id)) card.classList.add('card--selected');
  return card;
}

function renderActionBar() {
  const bar = document.createElement('div');
  bar.style.marginTop = '1.5rem';
  bar.id = 'prep-actions';

  const btn = document.createElement('button');
  btn.className = 'btn btn--primary';
  btn.textContent = 'Begin Gym Challenge →';
  btn.disabled = selection.size !== 3;
  btn.title = selection.size !== 3 ? 'Select exactly three Pokémon' : '';
  btn.addEventListener('click', () => navigate(ROUTES.PROJECT_BATTLE));
  bar.appendChild(btn);

  return bar;
}

function refreshSelectionUI() {
  for (const card of document.querySelectorAll('.card--selectable[data-pokemon-id]')) {
    const id = Number(card.dataset.pokemonId);
    const selected = selection.has(id);
    card.classList.toggle('card--selected', selected);
    const tag = card.querySelector('[data-role="select-tag"]');
    if (tag) tag.textContent = selected ? 'Selected ✓' : 'Click to select';
  }
  syncTeamSlots();
  const btn = document.querySelector('#prep-actions .btn');
  if (btn) {
    btn.disabled = selection.size !== 3;
    btn.title = selection.size !== 3 ? 'Select exactly three Pokémon' : '';
  }
  const label = document.querySelector('#project-view .form__label');
  if (label) label.textContent = `Your team (${selection.size}/3)`;
}

function syncTeamSlots() {
  const row = document.querySelector('#team-slots');
  if (!row) return;
  const slots = [...row.children];
  slots.forEach((slot, i) => {
    const id = [...selection][i];
    slot.innerHTML = '';
    if (id === undefined) {
      slot.className = 'team-slot';
      slot.textContent = `Slot ${i + 1}`;
      return;
    }
    const mon = MOCK_POOL.find((m) => m.id === id);
    slot.className = 'team-slot team-slot--filled';
    const img = document.createElement('img');
    img.src = mon.sprite;
    img.alt = mon.name;
    slot.append(img, document.createTextNode(mon.name));
  });
}