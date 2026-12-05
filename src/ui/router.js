/**
 * Hash-based router — no dependencies.
 *
 * Routes:
 *   #/login                 → Login page
 *   #/project               → Main Project (defaults to Gym Selection)
 *   #/project/gym           → Gym Selection view
 *   #/project/prepare       → Team Preparation view
 *   #/project/battle        → Battle Arena view
 *   #/project/results       → Results view
 *   #/project/dex           → Pokédex view
 *   #/contact               → Contact page
 */

export const ROUTES = {
  LOGIN: '/login',
  PROJECT: '/project',
  PROJECT_GYM: '/project/gym',
  PROJECT_PREPARE: '/project/prepare',
  PROJECT_BATTLE: '/project/battle',
  PROJECT_RESULTS: '/project/results',
  PROJECT_DEX: '/project/dex',
  CONTACT: '/contact',
};

/**
 * Parse a location hash into a route descriptor.
 * Pure function — unit tested in tests/router.test.js.
 *
 * @param {string} hash - e.g. '#/project/battle' or ''
 * @returns {{ page: 'login'|'project'|'contact', view: string|null }}
 */
export function parseRoute(hash) {
  const path = (hash || '').replace(/^#/, '') || ROUTES.PROJECT;

  if (path === ROUTES.LOGIN) return { page: 'login', view: null };
  if (path === ROUTES.CONTACT) return { page: 'contact', view: null };

  if (path === ROUTES.PROJECT) return { page: 'project', view: 'gym' };

  const view = path.slice(ROUTES.PROJECT.length + 1);
  const known = ['gym', 'prepare', 'battle', 'results', 'dex'];
  if (known.includes(view)) return { page: 'project', view };

  // Unknown paths fall back to the Main Project landing view.
  return { page: 'project', view: 'gym' };
}

/**
 * Navigate programmatically.
 * @param {string} route - one of ROUTES values
 */
export function navigate(route) {
  window.location.hash = `#${route}`;
}

/**
 * Start the router.
 * @param {object} options
 * @param {(route: { page: string, view: string|null }) => void} options.render
 */
export function startRouter({ render }) {
  const handle = () => render(parseRoute(window.location.hash));
  window.addEventListener('hashchange', handle);
  handle();
}