/**
 * Gym Selection view — choose a Gym Challenge.
 * Placeholder data (Phase 1); gyms become data-driven configuration in Phase 4.
 */

import { MOCK_GYMS } from '../../data/mock.js';
import { typeBadges } from '../../components/typeBadge.js';
import { notice } from '../../components/notice.js';
import { navigate, ROUTES } from '../router.js';

export function renderGymSelection(el) {
  el.innerHTML = '';

  const heading = document.createElement('div');
  heading.className = 'page-heading';
  heading.innerHTML = `
    <h1>Gym Selection</h1>
    <p>Choose a Gym Challenge. Each challenge is independent: prepare a team
    of three, manage your limited recovery items, and face five Gym Trainers
    before the Gym Leader.</p>
  `;
  el.appendChild(heading);

  el.appendChild(notice('Gym rosters shown are placeholders until Phase 4 (data-driven gym configuration).', 'warning'));

  const grid = document.createElement('div');
  grid.className = 'card-grid';

  for (const gym of MOCK_GYMS) {
    const card = document.createElement('article');
    card.className = 'card';

    const title = document.createElement('h3');
    title.textContent = gym.name;
    card.appendChild(title);

    card.appendChild(typeBadges(gym.types));

    const desc = document.createElement('p');
    desc.className = 'muted';
    desc.textContent = gym.description;
    card.appendChild(desc);

    const meta = document.createElement('p');
    meta.className = 'data-mono';
    meta.style.fontSize = '0.8rem';
    meta.textContent =
      `${gym.leader} · ${gym.trainerCount} trainers + leader · difficulty: ${gym.difficulty}`;
    card.appendChild(meta);

    const footer = document.createElement('div');
    footer.className = 'card__footer';

    const btn = document.createElement('button');
    btn.className = 'btn btn--primary';
    btn.textContent = gym.status === 'ready' ? 'Start Challenge' : 'Coming soon';
    btn.disabled = gym.status !== 'ready';
    btn.addEventListener('click', () => navigate(ROUTES.PROJECT_PREPARE));
    footer.appendChild(btn);

    card.appendChild(footer);
    grid.appendChild(card);
  }

  el.appendChild(grid);
}