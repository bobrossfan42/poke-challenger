/**
 * Pokemon Battle Lab — application entry point.
 * Boots the hash router; each route renders into #app via the shell.
 */

import './style.css';
import { registerAllGyms } from './data/gyms/index.js';
import { startRouter } from './ui/router.js';
import { createShell } from './ui/shell.js';
import { music } from './ui/audio.js';
import { renderLoginPage } from './ui/pages/loginPage.js';
import { renderProjectPage } from './ui/pages/projectPage.js';
import { renderContactPage } from './ui/pages/contactPage.js';

registerAllGyms();

const app = document.querySelector('#app');

startRouter({
  render({ page, view }) {
    const content = createShell(app, page);
    // Music context: battle routes are driven by the controller (battle vs
    // leader theme); everything else gets the exploration theme.
    if (!(page === 'project' && view === 'battle')) music.setContext('explore');
    if (page === 'login') renderLoginPage(content);
    else if (page === 'contact') renderContactPage(content);
    else renderProjectPage(content, view);
  },
});