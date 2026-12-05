/**
 * Pokédex view — the original 151, search by name/number, filter by type.
 *
 * Data: normalized local dataset (src/data/pokedex/pokedex-151.json),
 * built by scripts/fetch-pokedex.mjs. No live API calls at runtime.
 *
 * UI overhaul pass 2: cards carry a primary-type accent bar and status
 * chip; the detail panel is a type-tinted "entry" (halo sprite, text-box
 * description, accent stat bars). Accent is passed as the --dex-accent
 * custom property so the same CSS serves every type.
 */

import pokedex from '../../data/pokedex/pokedex-151.json';
import { GEN3_TYPES, typeBadges } from '../../components/typeBadge.js';
import { pokemonSprite } from '../../data/sprites.js';

const STAT_LABELS = {
  hp: 'HP',
  attack: 'Attack',
  defense: 'Defense',
  specialAttack: 'Sp. Atk',
  specialDefense: 'Sp. Def',
  speed: 'Speed',
};

/** Primary-type CSS var reference, e.g. "var(--type-grass)". */
function accentFor(types) {
  const primary = String(types?.[0] ?? 'normal').toLowerCase();
  return `var(--type-${primary})`;
}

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
  controls.className = 'dex-controls';

  const search = document.createElement('input');
  search.className = 'form__input dex-controls__search';
  search.type = 'search';
  search.placeholder = 'Search by name or number…';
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
  count.className = 'dex-controls__count data-mono muted';
  controls.appendChild(count);

  el.appendChild(controls);

  const layout = document.createElement('div');
  layout.className = 'dex-layout';

  const grid = document.createElement('div');
  grid.className = 'dex-grid';
  grid.id = 'dex-grid';

  const detail = document.createElement('aside');
  detail.id = 'dex-detail';
  detail.className = 'dex-detail';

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
  card.className = 'card card--selectable dex-card';
  card.style.setProperty('--dex-accent', accentFor(mon.types));
  if (isSelected) card.classList.add('card--selected');

  card.appendChild(
    pokemonSprite(mon.id, { alt: mon.displayName, className: 'dex-card__sprite' }),
  );

  const num = document.createElement('span');
  num.className = 'dex-card__num data-mono';
  num.textContent = `#${String(mon.id).padStart(3, '0')}`;
  card.appendChild(num);

  const name = document.createElement('h3');
  name.className = 'dex-card__name';
  name.textContent = mon.displayName;
  card.appendChild(name);

  card.appendChild(typeBadges(mon.types));

  const status = document.createElement('span');
  status.className = 'dex-card__status';
  if (mon.battleReady) {
    status.classList.add('dex-card__status--ready');
    status.textContent = 'Battle-ready ✓';
  } else {
    status.textContent = 'Dex data only';
  }
  card.appendChild(status);

  card.addEventListener('click', () => onSelect(mon));
  return card;
}

function renderDetail(container, mon) {
  container.innerHTML = '';
  const panel = document.createElement('div');
  panel.className = 'panel dex-panel';
  panel.style.setProperty('--dex-accent', accentFor(mon.types));

  const head = document.createElement('div');
  head.className = 'dex-panel__head';

  const spriteWrap = document.createElement('div');
  spriteWrap.className = 'dex-panel__sprite-wrap';
  spriteWrap.appendChild(
    pokemonSprite(mon.id, { alt: mon.displayName, className: 'dex-panel__sprite' }),
  );
  head.appendChild(spriteWrap);

  const titles = document.createElement('div');
  const num = document.createElement('p');
  num.className = 'dex-panel__num data-mono';
  num.textContent = `#${String(mon.id).padStart(3, '0')} · ${mon.genus}`;
  const name = document.createElement('h2');
  name.className = 'dex-panel__name';
  name.textContent = mon.displayName;
  titles.append(num, name);
  head.appendChild(titles);
  panel.appendChild(head);

  panel.appendChild(typeBadges(mon.types));

  const desc = document.createElement('p');
  desc.className = 'dex-entry';
  desc.textContent = mon.description || 'No Pokédex entry available.';
  panel.appendChild(desc);

  const stats = document.createElement('div');
  stats.className = 'dex-stats';
  for (const [key, label] of Object.entries(STAT_LABELS)) {
    const value = mon.baseStats[key];
    const row = document.createElement('div');
    row.className = 'dex-stat';

    const lab = document.createElement('span');
    lab.className = 'dex-stat__label';
    lab.textContent = label;

    const bar = document.createElement('div');
    bar.className = 'dex-stat__bar';
    const fill = document.createElement('div');
    fill.className = 'dex-stat__fill';
    fill.style.width = `${Math.min(100, (value / 200) * 100)}%`;
    bar.appendChild(fill);

    const val = document.createElement('span');
    val.className = 'dex-stat__value data-mono';
    val.textContent = String(value);

    row.append(lab, bar, val);
    stats.appendChild(row);
  }
  panel.appendChild(stats);

  const abilities = document.createElement('p');
  abilities.className = 'dex-abilities';
  abilities.innerHTML = '<strong>Abilities:</strong> ';
  abilities.appendChild(
    document.createTextNode(
      mon.abilities.map((a) => a.name.replaceAll('-', ' ') + (a.hidden ? ' (hidden)' : '')).join(', '),
    ),
  );
  panel.appendChild(abilities);

  const phys = document.createElement('p');
  phys.className = 'dex-facts data-mono';
  phys.textContent = `Height: ${(mon.heightDm / 10).toFixed(1)} m · Weight: ${(mon.weightHg / 10).toFixed(1)} kg`;
  panel.appendChild(phys);

  const status = document.createElement('span');
  status.className = 'dex-card__status';
  status.style.alignSelf = 'flex-start';
  if (mon.battleReady) {
    status.classList.add('dex-card__status--ready');
    status.textContent = 'Battle-ready — validated Gen III battle data';
  } else {
    status.textContent = 'Pokédex data only';
  }
  panel.appendChild(status);

  container.appendChild(panel);
}
