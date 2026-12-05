/**
 * Gym Selection view (Phase 4.6) — data-driven from the gym registry.
 *
 * Gyms come from src/data/gyms/ (registered at startup); nothing about a
 * gym is hardcoded here. Today the registry ships one gym (Pewter); future
 * gyms appear automatically as configs are added.
 */

import { GYM_IDS } from '../../data/gyms/index.js';
import { getGymConfig, getChallenge } from '../../state/challenge.js';
import { typeBadge } from '../../components/typeBadge.js';
import { notice } from '../../components/notice.js';
import { navigate, ROUTES } from '../router.js';

export function renderGymSelection(el) {
  el.innerHTML = '';

  const heading = document.createElement('div');
  heading.className = 'page-heading';
  heading.innerHTML = `
    <h1>Gym Selection</h1>
    <p>Choose a Gym Challenge. Each challenge is independent: prepare a team
    of three, manage your limited recovery items, and face the Gym Trainers
    in order before the Gym Leader.</p>
  `;
  el.appendChild(heading);

  const active = getChallenge();
  if (active) {
    el.appendChild(
      notice('A Gym Challenge is already in progress — continue it from the Battle Arena.', 'info'),
    );
    const resume = document.createElement('button');
    resume.className = 'btn btn--primary';
    resume.style.marginBottom = '1rem';
    resume.textContent = 'Continue Challenge →';
    resume.addEventListener('click', () => navigate(ROUTES.PROJECT_BATTLE));
    el.appendChild(resume);
  }

  const grid = document.createElement('div');
  grid.className = 'card-grid';

  for (const gymId of GYM_IDS) {
    const gym = getGymConfig(gymId);
    if (!gym) continue;

    const card = document.createElement('article');
    card.className = 'card';

    const title = document.createElement('h3');
    title.textContent = gym.gym.name;
    card.appendChild(title);

    // Specialty badge.
    const badges = document.createElement('div');
    badges.className = 'type-badges';
    badges.appendChild(typeBadge(gym.gym.specialty.toLowerCase()));
    card.appendChild(badges);

    const desc = document.createElement('p');
    desc.className = 'muted';
    desc.textContent = gym.gym.description;
    card.appendChild(desc);

    const meta = document.createElement('p');
    meta.className = 'data-mono';
    meta.style.fontSize = '0.8rem';
    const trainers = gym.encounters.filter((e) => e.kind === 'trainer').length;
    meta.textContent =
      `${gym.gym.leader.name}, ${gym.gym.leader.title} · ` +
      `${trainers} Gym Trainers + Leader · badge: ${gym.gym.badge}`;
    card.appendChild(meta);

    const pool = document.createElement('p');
    pool.className = 'muted';
    pool.style.fontSize = '0.8rem';
    pool.textContent = `Selection pool: ${gym.playerPool.length} Pokémon · ` +
      `items: ${gym.itemAllotment.map((a) => `${a.quantity}× ${a.item}`).join(', ')}`;
    card.appendChild(pool);

    const footer = document.createElement('div');
    footer.className = 'card__footer';
    const btn = document.createElement('button');
    btn.className = 'btn btn--primary';
    btn.textContent = active ? 'New challenge (restarts)' : 'Start Challenge';
    btn.addEventListener('click', () => navigate(ROUTES.PROJECT_PREPARE));
    footer.appendChild(btn);
    card.appendChild(footer);

    grid.appendChild(card);
  }

  el.appendChild(grid);
}