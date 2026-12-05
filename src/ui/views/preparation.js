/**
 * Team Preparation view (Phase 4.4) — pick exactly 3 Pokémon from the gym's
 * curated pool and begin the challenge.
 *
 * Real data throughout: the pool comes from the registered gym config
 * (levels/movesets preconfigured per spec §2.2), the item allotment is
 * fixed by the config (§2.5 — no picker), and "Begin Gym Challenge" starts
 * the persistent challenge store (src/state/challenge.js).
 */

import pokedex from '../../data/pokedex/pokedex-151.json';
import { getGymConfig, startChallenge, getChallenge } from '../../state/challenge.js';
import { GYM_IDS } from '../../data/gyms/index.js';
import { typeBadges } from '../../components/typeBadge.js';
import { notice } from '../../components/notice.js';
import { pokemonSprite } from '../../data/sprites.js';
import { itemDisplay } from '../../data/items.js';
import { getMove } from '../../engine/moveCatalog.js';
import { navigate, ROUTES } from '../router.js';

// Selection state persists while navigating views within this tab.
const selection = new Set();

export function renderPreparation(el) {
  el.innerHTML = '';

  const gymId = GYM_IDS[0];
  const gym = getGymConfig(gymId);
  if (!gym) {
    el.appendChild(notice('No gym configurations are registered.', 'warning'));
    return;
  }

  // An active challenge overrides selection — jump straight to the arena.
  if (getChallenge()) {
    el.appendChild(
      notice('A Gym Challenge is already in progress — head to the Battle Arena to continue.', 'info'),
    );
    const btn = document.createElement('button');
    btn.className = 'btn btn--primary';
    btn.textContent = 'Continue Challenge →';
    btn.addEventListener('click', () => navigate(ROUTES.PROJECT_BATTLE));
    el.appendChild(btn);
    return;
  }

  const heading = document.createElement('div');
  heading.className = 'page-heading';
  heading.innerHTML = `
    <h1>Team Preparation</h1>
    <p>Select exactly three Pokémon for the ${gym.gym.name}. Levels, stats
    and movesets are preconfigured. Your team's HP, PP, status conditions,
    fainted state and items all persist across the whole route — two Gym
    Trainers, then ${gym.gym.leader.name}.</p>
  `;
  el.appendChild(heading);

  el.appendChild(renderTeamSlots());

  // Fixed item allotment (spec §2.5) — shown, not chosen.
  el.appendChild(renderAllotment(gym));

  const h2 = document.createElement('h2');
  h2.textContent = 'Selection pool';
  el.appendChild(h2);

  const grid = document.createElement('div');
  grid.className = 'card-grid';
  for (const entry of gym.playerPool) grid.appendChild(renderPoolCard(gymId, entry));
  el.appendChild(grid);

  el.appendChild(renderActionBar(gymId));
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

  const hint = document.createElement('p');
  hint.className = 'muted';
  hint.style.fontSize = '0.8rem';
  hint.textContent =
    'Slot order is deployment order — the first healthy Pokémon leads. ' +
    'Use the arrows to reorder before you begin.';
  wrap.appendChild(hint);

  syncTeamSlots();
  return wrap;
}

function renderAllotment(gym) {
  const wrap = document.createElement('div');
  wrap.className = 'panel';
  wrap.style.marginBottom = '1.5rem';

  const h2 = document.createElement('h2');
  h2.textContent = 'Recovery items (fixed allotment)';
  wrap.appendChild(h2);

  const row = document.createElement('div');
  row.className = 'slot-row';
  for (const allot of gym.itemAllotment) {
    const display = itemDisplay(allot.item);
    const chip = document.createElement('div');
    chip.className = 'team-slot team-slot--filled';
    chip.title = display?.description ?? '';

    if (display) {
      const img = document.createElement('img');
      img.src = display.spriteUrl;
      img.alt = display.name;
      img.loading = 'lazy';
      img.addEventListener('error', () => {
        img.src = display.fallbackUrl;
      }, { once: true });
      chip.appendChild(img);
    }

    const label = document.createElement('span');
    label.innerHTML = `<strong>${display?.name ?? allot.item}</strong> ×${allot.quantity}`;
    chip.appendChild(label);
    row.appendChild(chip);
  }
  wrap.appendChild(row);

  const note = document.createElement('p');
  note.className = 'muted';
  note.style.fontSize = '0.85rem';
  note.textContent =
    'The allotment is fixed for this challenge — no refills, no unlimited healing (spec §2.5). ' +
    'Items work in battle (using one costs your turn) and between encounters.';
  wrap.appendChild(note);
  return wrap;
}

function renderPoolCard(gymId, entry) {
  const species = pokedex.find((p) => p.id === entry.speciesId);
  const card = document.createElement('article');
  card.className = 'card card--selectable';
  card.dataset.pokemonId = String(entry.speciesId);

  const img = pokemonSprite(entry.speciesId, {
    alt: species.displayName,
    className: 'card__sprite',
  });
  card.appendChild(img);

  const name = document.createElement('h3');
  name.textContent = `#${String(entry.speciesId).padStart(3, '0')} ${species.displayName}`;
  card.appendChild(name);

  card.appendChild(typeBadges(species.types));

  const lvl = document.createElement('p');
  lvl.className = 'data-mono muted';
  lvl.style.fontSize = '0.8rem';
  lvl.textContent = `Lv. ${entry.level}`;
  card.appendChild(lvl);

  // Base stats — facts only, same spirit as the moveset line.
  const bs = species.baseStats;
  const stats = document.createElement('p');
  stats.className = 'data-mono muted pool-card__stats';
  stats.textContent =
    `HP ${bs.hp} · ATK ${bs.attack} · DEF ${bs.defense} · ` +
    `SP.A ${bs.specialAttack} · SP.D ${bs.specialDefense} · SPD ${bs.speed}`;
  card.appendChild(stats);

  const moves = document.createElement('p');
  moves.className = 'muted';
  moves.style.fontSize = '0.8rem';
  moves.textContent = entry.moves
    .map((slug) => getMove(slug)?.name ?? slug)
    .join(' · ');
  card.appendChild(moves);

  const footer = document.createElement('div');
  footer.className = 'card__footer';
  const tag = document.createElement('span');
  tag.className = 'muted';
  tag.dataset.role = 'select-tag';
  tag.textContent = selection.has(entry.speciesId) ? 'Selected ✓' : 'Click to select';
  footer.appendChild(tag);
  card.appendChild(footer);

  card.addEventListener('click', () => {
    if (selection.has(entry.speciesId)) {
      selection.delete(entry.speciesId);
    } else if (selection.size < 3) {
      selection.add(entry.speciesId);
    }
    refreshSelectionUI();
  });

  if (selection.has(entry.speciesId)) card.classList.add('card--selected');
  return card;
}

function renderActionBar(gymId) {
  const bar = document.createElement('div');
  bar.style.marginTop = '1.5rem';
  bar.id = 'prep-actions';

  const btn = document.createElement('button');
  btn.className = 'btn btn--primary';
  btn.textContent = 'Begin Gym Challenge →';
  btn.disabled = selection.size !== 3;
  btn.title = selection.size !== 3 ? 'Select exactly three Pokémon' : '';
  btn.addEventListener('click', () => {
    try {
      startChallenge(gymId, [...selection]);
    } catch (err) {
      // startChallenge validates loudly (spec §4.2 rule) — surface it.
      alert(err.message);
      return;
    }
    navigate(ROUTES.PROJECT_BATTLE);
  });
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
    const species = pokedex.find((p) => p.id === id);
    slot.className = 'team-slot team-slot--filled';
    const img = pokemonSprite(id, { alt: species.displayName });
    img.style.width = '64px';
    img.style.height = '64px';
    slot.append(img, document.createTextNode(species.displayName));

    // Deployment-order controls: slot order = send-out order for the first
    // battle (the first healthy mon leads; faints persist, spec §2.4).
    const order = [...selection];
    const controls = document.createElement('div');
    controls.className = 'party-reorder';
    const up = document.createElement('button');
    up.className = 'btn btn--small party-reorder__btn';
    up.textContent = '▲';
    up.title = `Move ${species.displayName} up in deployment order`;
    up.setAttribute('aria-label', up.title);
    up.disabled = i === 0;
    up.addEventListener('click', () => moveSelection(i, i - 1));
    const down = document.createElement('button');
    down.className = 'btn btn--small party-reorder__btn';
    down.textContent = '▼';
    down.title = `Move ${species.displayName} down in deployment order`;
    down.setAttribute('aria-label', down.title);
    down.disabled = i === order.length - 1;
    down.addEventListener('click', () => moveSelection(i, i + 1));
    controls.append(up, down);
    slot.appendChild(controls);
  });
}

/** Reorder the selection Set — insertion order is the deployment order. */
function moveSelection(from, to) {
  const order = [...selection];
  if (to < 0 || to >= order.length) return;
  const [id] = order.splice(from, 1);
  order.splice(to, 0, id);
  selection.clear();
  order.forEach((x) => selection.add(x));
  refreshSelectionUI();
}