/**
 * Pokédex view — search by name/number and filter by type.
 * Phase 1: placeholder subset of the 151 with Gen V animated sprites.
 * Phase 2 completes the roster and adds historical Gen III battle data.
 */

import { MOCK_POKEDEX } from '../../data/mock.js';
import { GEN3_TYPES, typeBadges } from '../../components/typeBadge.js';
import { notice } from '../../components/notice.js';

export function renderPokedex(el) {
  el.innerHTML = '';

  const heading = document.createElement('div');
  heading.className = 'page-heading';
  heading.innerHTML = `
    <h1>Pokédex</h1>
    <p>Browse the original 151. Search by name or number and filter by type.
    Battle-ready Pokémon gain their Generation III data in Phase 2.</p>
  `;
  el.appendChild(heading);

  el.appendChild(notice('Showing a 12-Pokémon preview subset; the full 151 arrive in Phase 2 (PokéAPI normalization).', 'warning'));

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
  count.id = 'dex-count';
  controls.appendChild(count);

  el.appendChild(controls);

  const grid = document.createElement('div');
  grid.className = 'card-grid';
  grid.id = 'dex-grid';
  el.appendChild(grid);

  function applyFilters() {
    const q = search.value.trim().toLowerCase();
    const type = typeFilter.value;

    grid.innerHTML = '';
    let shown = 0;

    for (const mon of MOCK_POKEDEX) {
      const matchesQuery =
        !q ||
        mon.name.toLowerCase().includes(q) ||
        String(mon.id) === q ||
        String(mon.id).padStart(3, '0').startsWith(q);
      const matchesType = !type || mon.types.includes(type);
      if (!matchesQuery || !matchesType) continue;

      grid.appendChild(renderDexCard(mon));
      shown++;
    }

    count.textContent = `${shown} shown`;

    if (shown === 0) {
      const empty = document.createElement('p');
      empty.className = 'muted';
      empty.textContent = 'No matches in the preview subset.';
      grid.appendChild(empty);
    }
  }

  search.addEventListener('input', applyFilters);
  typeFilter.addEventListener('change', applyFilters);
  applyFilters();
}

function renderDexCard(mon) {
  const card = document.createElement('article');
  card.className = 'card';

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

  const battleReady = document.createElement('p');
  battleReady.className = 'muted';
  battleReady.style.fontSize = '0.78rem';
  battleReady.textContent = 'Battle data: Phase 2';
  card.appendChild(battleReady);

  return card;
}