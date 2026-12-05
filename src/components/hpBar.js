/**
 * HP bar component (presentation only).
 * @param {number} hp
 * @param {number} maxHp
 * @returns {HTMLElement}
 */
export function hpBar(hp, maxHp) {
  const pct = maxHp > 0 ? Math.max(0, Math.min(100, (hp / maxHp) * 100)) : 0;

  const wrap = document.createElement('div');
  wrap.className = 'hp-bar';
  wrap.setAttribute('role', 'progressbar');
  wrap.setAttribute('aria-valuemin', '0');
  wrap.setAttribute('aria-valuemax', String(maxHp));
  wrap.setAttribute('aria-valuenow', String(hp));

  const fill = document.createElement('div');
  fill.className = 'hp-bar__fill';
  if (pct <= 20) fill.classList.add('hp-bar__fill--low');
  else if (pct <= 50) fill.classList.add('hp-bar__fill--mid');
  fill.style.width = `${pct}%`;

  wrap.appendChild(fill);
  return wrap;
}