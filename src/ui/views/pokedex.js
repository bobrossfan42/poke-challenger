/**
 * Pokédex view — the original 151, search by name/number, filter by type.
 *
 * Data: normalized local dataset (src/data/pokedex/pokedex-151.json),
 * built by scripts/fetch-pokedex.mjs. No live API calls at runtime.
 * Detail panel shows Pokédex info; battle data columns arrive with
 * Phase 3 (engine) as species become battle-ready.
 */

import pokedex from '../../data/pokedex/pokedex-151.json';
import { GEN3_TYPES, typeBadges, typeBadge } from '../../components/typeBadge.js';
import { notice } from '../../components/notice.js';
import { pokemonSprite } from '../../data/sprites.js';

const STAT_LABELS = {
  hp: 'HP',
  attack: 'Attack',
  defense: 'Defense',
  specialAttack: 'Sp. Atk',
  specialDefense: 'Sp. Def',
  speed: 'Speed',
};

export function renderPokedex(el) {
  el.innerHTML = '';

  const heading = document.createElement('div');
  heading.className = 'page-heading';
  heading.innerHTML = `
    <h1>Pokédex</h1>
    <p>The original 151. Search by name or number, filter by type, and select
    a Pokémon for full details. Species marked <strong>battle-ready</strong>
    have validated Generation III battle data.</p>
  `;
  el.appendChild(heading);

  const controls = document.createElement('div');
  controls.className = 'form__actions';
  controls.style.marginBottom = '1.5rem';

  const search = document.createElement('input');
  search.className = 'form__input';
  search.type = 'search';
  search.placeholder = 'Search by name or number…';
  search.style.maxWidth = '260px';
  search.setAttribute('aria-label', 'Search Pokédex');
  controls.appendChild(search);

  const typeFilter = document.createElement('select');
  typeFilter.className = 'form__select';
  typeFilter.setAttribute('aria-label', 'Filter by type');
  const allOption = document.createElement('option');
  allOption.value = '';
  allOption.textContent = 'All types';
  typeFilter.appendChild(allOption);
  for (const t of GEN3_TYPES) {
    const opt = document.createElement('option');
    opt.value = t;
    opt.textContent = t[0].toUpperCase() + t.slice(1);
    typeFilter.appendChild(opt);
  }
  controls.appendChild(typeFilter);

  const count = document.createElement('span');
  count.className = 'muted data-mono';
  controls.appendChild(count);

  el.appendChild(controls);

  const layout = document.createElement('div');
  layout.style.display = 'grid';
  layout.style.gridTemplateColumns = 'minmax(0, 1fr) 320px';
  layout.style.gap = '1.5rem';
  layout.style.alignItems = 'start';

  const grid = document.createElement('div');
  grid.className = 'card-grid';
  grid.id = 'dex-grid';

  const detail = document.createElement('aside');
  detail.id = 'dex-detail';
  detail.style.position = 'sticky';
  detail.style.top = '80px';

  layout.append(grid, detail);
  el.appendChild(layout);

  let selectedId = null;

  function applyFilters() {
    const q = search.value.trim().toLowerCase();
    const type = typeFilter.value;

    grid.innerHTML = '';
    let shown = 0;

    for (const mon of pokedex) {
      const matchesQuery =
        !q ||
        mon.name.includes(q) ||
        mon.displayName.toLowerCase().includes(q) ||
        String(mon.id) === q ||
        String(mon.id).padStart(3, '0').startsWith(q);
      const matchesType = !type || mon.types.includes(type);
      if (!matchesQuery || !matchesType) continue;

      grid.appendChild(renderDexCard(mon, mon.id === selectedId, (m) => {
        selectedId = m.id;
        renderDetail(detail, m);
        applyFilters(); // re-render grid to update selection highlight
      }));
      shown++;
    }

    count.textContent = `${shown} / ${pokedex.length}`;

    if (shown === 0) {
      const empty = document.createElement('p');
      empty.className = 'muted';
      empty.textContent = 'No matches.';
      grid.appendChild(empty);
    }
  }

  search.addEventListener('input', applyFilters);
  typeFilter.addEventListener('change', applyFilters);
  applyFilters();

  // Show the first entry in the detail panel initially.
  renderDetail(detail, pokedex[0]);
  selectedId = pokedex[0].id;
}

function renderDexCard(mon, isSelected, onSelect) {
  const card = document.createElement('article');
  card.className = 'card card--selectable';
  if (isSelected) card.classList.add('card--selected');

  card.appendChild(pokemonSprite(mon.id, { alt: mon.displayName, className: 'card__sprite' }));

  const name = document.createElement('h3');
  name.textContent = `#${String(mon.id).padStart(3, '0')} ${mon.displayName}`;
  card.appendChild(name);

  card.appendChild(typeBadges(mon.types));

  const meta = document.createElement('p');
  meta.className = 'muted';
  meta.style.fontSize = '0.78rem';
  meta.textContent = mon.battleReady ? 'Battle-ready ✓' : 'Pokédex data only';
  card.appendChild(meta);

  card.addEventListener('click', () => onSelect(mon));
  return card;
}

function renderDetail(container, mon) {
  container.innerHTML = '';
  const panel = document.createElement('div');
  panel.className = 'panel';

  const head = document.createElement('div');
  head.style.display = 'flex';
  head.style.alignItems = 'center';
  head.style.gap = '0.75rem';
  head.appendChild(
    pokemonSprite(mon.id, {
      alt: mon.displayName,
      className: 'card__sprite',
    }),
  );

  const titles = document.createElement('div');
  const name = document.createElement('h2');
  name.style.margin = '0';
  name.textContent = mon.displayName;
  const num = document.createElement('p');
  num.className = 'data-mono muted';
  num.style.margin = '0';
  num.textContent = `#${String(mon.id).padStart(3, '0')} · ${mon.genus}`;
  titles.append(name, num);
  head.appendChild(titles);
  panel.appendChild(head);

  panel.appendChild(typeBadges(mon.types));

  const desc = document.createElement('p');
  desc.style.fontSize = '0.9rem';
  desc.textContent = mon.description || 'No Pokédex entry available.';
  panel.appendChild(desc);

  const stats = document.createElement('div');
  stats.className = 'data-mono';
  stats.style.fontSize = '0.8rem';
  for (const [key, label] of Object.entries(STAT_LABELS)) {
    const value = mon.baseStats[key];
    const row = document.createElement('div');
    row.style.display = 'flex';
    row.style.alignItems = 'center';
    row.style.gap = '0.5rem';
    row.style.marginBottom = '0.2rem';

    const lab = document.createElement('span');
    lab.style.width = '5.5em';
    lab.textContent = label;

    const bar = document.createElement('div');
    bar.className = 'hp-bar';
    bar.style.flex = '1';
    const fill = document.createElement('div');
    fill.className = 'hp-bar__fill';
    fill.style.width = `${Math.min(100, (value / 200) * 100)}%`;
    bar.appendChild(fill);

    const val = document.createElement('span');
    val.style.width = '2.5em';
    val.style.textAlign = 'right';
    val.textContent = String(value);

    row.append(lab, bar, val);
    stats.appendChild(row);
  }
  panel.appendChild(stats);

  const abilities = document.createElement('p');
  abilities.style.fontSize = '0.85rem';
  abilities.innerHTML = '<strong>Abilities:</strong> ';
  abilities.appendChild(
    document.createTextNode(
      mon.abilities.map((a) => a.name.replaceAll('-', ' ') + (a.hidden ? ' (hidden)' : '')).join(', '),
    ),
  );
  panel.appendChild(abilities);

  const phys = document.createElement('p');
  phys.className = 'muted data-mono';
  phys.style.fontSize = '0.78rem';
  phys.textContent = `Height: ${(mon.heightDm / 10).toFixed(1)} m · Weight: ${(mon.weightHg / 10).toFixed(1)} kg`;
  panel.appendChild(phys);

  const badges = document.createElement('div');
  badges.className = 'type-badges';
  badges.appendChild(typeBadge(mon.battleReady ? 'grass' : 'normal'));
  badges.lastChild.textContent = mon.battleReady ? 'battle-ready' : 'dex data';
  panel.appendChild(badges);

  container.appendChild(panel);
}