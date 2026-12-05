/**
 * Results view — challenge outcome and team recap.
 * Placeholder layout; real results are produced from Gym Challenge state in Phase 4.
 */

import { MOCK_POOL, MOCK_BATTLE } from '../../data/mock.js';
import { typeBadges } from '../../components/typeBadge.js';
import { hpBar } from '../../components/hpBar.js';
import { notice } from '../../components/notice.js';
import { navigate, ROUTES } from '../router.js';

export function renderResults(el) {
  el.innerHTML = '';

  const heading = document.createElement('div');
  heading.className = 'page-heading';
  heading.innerHTML = `
    <h1>Results</h1>
    <p>Challenge outcome, team condition and item usage are summarized here
    when a Gym Challenge ends.</p>
  `;
  el.appendChild(heading);

  el.appendChild(notice('This is a preview with placeholder outcome data — real results come with the Phase 4 Gym Challenge system.', 'warning'));

  const panel = document.createElement('div');
  panel.className = 'panel';
  panel.style.marginBottom = '1.5rem';

  const outcome = document.createElement('h2');
  outcome.textContent = 'Preview outcome: Badge earned (example)';
  outcome.style.color = 'var(--color-accent)';
  panel.appendChild(outcome);

  const summary = document.createElement('p');
  summary.className = 'muted';
  summary.textContent =
    'Gym Trainers defeated: 5/5 · Gym Leader defeated: yes · Items used: 1 · Pokémon fainted: 0';
  panel.appendChild(summary);
  el.appendChild(panel);

  const h2 = document.createElement('h2');
  h2.textContent = 'Team condition at end of challenge';
  el.appendChild(h2);

  const grid = document.createElement('div');
  grid.className = 'card-grid';
  for (const mon of MOCK_POOL.slice(0, 3)) {
    const card = document.createElement('article');
    card.className = 'card';

    const img = document.createElement('img');
    img.className = 'card__sprite';
    img.src = mon.sprite;
    img.alt = mon.name;
    img.loading = 'lazy';
    card.appendChild(img);

    const name = document.createElement('h3');
    name.textContent = mon.name;
    card.appendChild(name);

    card.appendChild(typeBadges(mon.types));

    const hpText = document.createElement('p');
    hpText.className = 'data-mono';
    hpText.style.fontSize = '0.8rem';
    hpText.textContent = `${MOCK_BATTLE.hp} / ${MOCK_BATTLE.player.maxHp} HP · no status condition`;
    card.appendChild(hpText);
    card.appendChild(hpBar(MOCK_BATTLE.hp, MOCK_BATTLE.player.maxHp));

    grid.appendChild(card);
  }
  el.appendChild(grid);

  const actions = document.createElement('div');
  actions.className = 'form__actions';
  actions.style.marginTop = '1.5rem';

  const again = document.createElement('button');
  again.className = 'btn btn--primary';
  again.textContent = 'Start a new challenge';
  again.addEventListener('click', () => navigate(ROUTES.PROJECT));
  actions.appendChild(again);

  const dex = document.createElement('button');
  dex.className = 'btn';
  dex.textContent = 'Open Pokédex';
  dex.addEventListener('click', () => navigate(ROUTES.PROJECT_DEX));
  actions.appendChild(dex);

  el.appendChild(actions);
}