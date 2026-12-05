/**
 * Application shell — header (title + page navigation + session),
 * main content slot, and footer. Re-created on each route change.
 */

import { getSession, signOut, onSessionChange } from '../state/session.js';
import { ROUTES } from './router.js';
import { music } from './audio.js';

const NAV_LINKS = [
  { label: 'Login', route: ROUTES.LOGIN, page: 'login' },
  { label: 'Main Project', route: ROUTES.PROJECT, page: 'project' },
  { label: 'Contact', route: ROUTES.CONTACT, page: 'contact' },
];

/**
 * Build the app shell around a content element.
 * @param {HTMLElement} container - the #app element
 * @param {'login'|'project'|'contact'} activePage
 * @returns {HTMLElement} the main content element to render into
 */
export function createShell(container, activePage) {
  container.innerHTML = '';

  const shell = document.createElement('div');
  shell.className = 'app-shell';

  shell.appendChild(createHeader(activePage));

  const main = document.createElement('main');
  main.className = 'app-main';
  main.id = 'main';
  shell.appendChild(main);

  const footer = document.createElement('footer');
  footer.className = 'app-footer';
  footer.textContent =
    'Pokemon Battle Lab — a Gym Challenge simulator. Fan project; not affiliated with Nintendo or The Pokémon Company.';
  shell.appendChild(footer);

  container.appendChild(shell);
  return main;
}

function createHeader(activePage) {
  const header = document.createElement('header');
  header.className = 'app-header';

  const inner = document.createElement('div');
  inner.className = 'app-header__inner';

  const title = document.createElement('a');
  title.className = 'app-title';
  title.href = `#${ROUTES.PROJECT}`;
  title.textContent = 'Pokémon Battle Lab';
  inner.appendChild(title);

  const nav = document.createElement('nav');
  nav.className = 'app-nav';
  nav.setAttribute('aria-label', 'Primary');
  for (const link of NAV_LINKS) {
    const a = document.createElement('a');
    a.className = 'app-nav__link';
    if (link.page === activePage) a.classList.add('app-nav__link--active');
    a.href = `#${link.route}`;
    a.textContent = link.label;
    nav.appendChild(a);
  }
  inner.appendChild(nav);

  const musicSlot = document.createElement('div');
  musicSlot.className = 'app-header__music';
  renderMusicToggle(musicSlot);
  inner.appendChild(musicSlot);

  const session = document.createElement('div');
  session.className = 'app-header__session';
  renderSession(session);
  onSessionChange((s) => renderSession(session));
  inner.appendChild(session);

  header.appendChild(inner);
  return header;
}

/**
 * Header music toggle. The shell is re-created on every route change, so
 * the button always reads fresh state from the audio singleton; the mute
 * choice itself persists in localStorage (see audio.js).
 */
function renderMusicToggle(el) {
  el.innerHTML = '';
  const btn = document.createElement('button');
  btn.type = 'button';
  btn.className = 'btn btn--small music-toggle';
  const muted = music.isMuted();
  btn.setAttribute('aria-pressed', String(!muted));
  btn.title = muted ? 'Unmute background music' : 'Mute background music';
  btn.textContent = muted ? 'Music: Off' : 'Music: On';
  btn.addEventListener('click', () => {
    music.toggleMute();
    renderMusicToggle(el);
  });
  el.appendChild(btn);
}

function renderSession(el) {
  el.innerHTML = '';
  const session = getSession();

  if (session) {
    const label = document.createElement('span');
    label.textContent = session.email;
    el.appendChild(label);

    const btn = document.createElement('button');
    btn.className = 'btn btn--small btn--danger';
    btn.textContent = 'Log out';
    btn.addEventListener('click', () => {
      signOut();
      window.location.hash = `#${ROUTES.LOGIN}`;
    });
    el.appendChild(btn);
  } else {
    const hint = document.createElement('span');
    hint.textContent = 'Not signed in';
    el.appendChild(hint);
  }
}