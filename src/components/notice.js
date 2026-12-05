/**
 * Notice banner component.
 * @param {string} message
 * @param {'info'|'success'|'warning'} [kind='info']
 * @returns {HTMLElement}
 */
export function notice(message, kind = 'info') {
  const el = document.createElement('div');
  el.className = `notice notice--${kind}`;
  el.setAttribute('role', kind === 'warning' ? 'alert' : 'status');
  el.textContent = message;
  return el;
}