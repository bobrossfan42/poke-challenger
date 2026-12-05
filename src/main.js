/**
 * Pokemon Battle Lab — application entry point.
 * Boots the hash router; each route renders into #app via the shell.
 */

import './style.css';
import { startRouter } from './ui/router.js';
import { createShell } from './ui/shell.js';
import { renderLoginPage } from './ui/pages/loginPage.js';
import { renderProjectPage } from './ui/pages/projectPage.js';
import { renderContactPage } from './ui/pages/contactPage.js';

const app = document.querySelector('#app');

startRouter({
  render({ page, view }) {
    const content = createShell(app, page);
    if (page === 'login') renderLoginPage(content);
    else if (page === 'contact') renderContactPage(content);
    else renderProjectPage(content, view);
  },
});