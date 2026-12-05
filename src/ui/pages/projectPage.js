/**
 * Main Project page — hosts the five challenge views behind a sub-nav:
 * Gym Selection → Team Preparation → Battle Arena → Results, plus Pokédex.
 */

import { ROUTES } from '../router.js';
import { renderGymSelection } from '../views/gymSelection.js';
import { renderPreparation } from '../views/preparation.js';
import { renderBattleArena } from '../views/battleArena.js';
import { renderResults } from '../views/results.js';
import { renderPokedex } from '../views/pokedex.js';

const SUB_VIEWS = [
  { key: 'gym', label: 'Gym Selection', route: ROUTES.PROJECT_GYM, render: renderGymSelection },
  { key: 'prepare', label: 'Team Preparation', route: ROUTES.PROJECT_PREPARE, render: renderPreparation },
  { key: 'battle', label: 'Battle Arena', route: ROUTES.PROJECT_BATTLE, render: renderBattleArena },
  { key: 'results', label: 'Results', route: ROUTES.PROJECT_RESULTS, render: renderResults },
  { key: 'dex', label: 'Pokédex', route: ROUTES.PROJECT_DEX, render: renderPokedex },
];

/**
 * @param {HTMLElement} el - main content element
 * @param {string} view - one of 'gym' | 'prepare' | 'battle' | 'results' | 'dex'
 */
export function renderProjectPage(el, view) {
  el.innerHTML = '';

  el.appendChild(renderSubNav(view));

  const target = SUB_VIEWS.find((v) => v.key === view) ?? SUB_VIEWS[0];

  const content = document.createElement('section');
  content.id = 'project-view';
  // Per-view root class: lets styles scope one-shot entrance animations to
  // static views (e.g. .view--gym) without replaying them on frequent
  // re-renders (the battle arena re-renders every playback frame).
  content.classList.add(`view--${target.key}`);
  el.appendChild(content);

  target.render(content);
}

function renderSubNav(activeView) {
  const nav = document.createElement('nav');
  nav.className = 'sub-nav';
  nav.setAttribute('aria-label', 'Gym Challenge');

  for (const v of SUB_VIEWS) {
    const a = document.createElement('a');
    a.className = 'sub-nav__link';
    if (v.key === activeView) {
      a.classList.add('sub-nav__link--active');
      a.setAttribute('aria-current', 'page');
    }
    a.href = `#${v.route}`;
    a.textContent = v.label;
    nav.appendChild(a);
  }
  return nav;
}