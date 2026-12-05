/**
 * HP bar component (presentation only).
 *
 * When a `key` is provided, the bar ANIMATES like the original games:
 * the fill drains smoothly from its previous width, and a pale "trail"
 * segment marks the just-lost HP, draining a beat behind (the modern
 * mainline look). The component remembers the last rendered percentage
 * per key across re-renders (the battle view rebuilds DOM each turn).
 *
 * Healing / send-out (percentage going UP) snaps instantly — the games
 * only animate damage, never gains.
 *
 * @param {number} hp
 * @param {number} maxHp
 * @param {{ key?: string }} [opts] - key enables animated draining
 * @returns {HTMLElement}
 */

/** Last rendered HP percentage per key (bounded: keys are tiny). */
const lastPct = new Map();

const raf =
  typeof requestAnimationFrame === 'function'
    ? (fn) => requestAnimationFrame(fn)
    : (fn) => setTimeout(fn, 16);

export function hpBar(hp, maxHp, { key } = {}) {
  const pct = maxHp > 0 ? Math.max(0, Math.min(100, (hp / maxHp) * 100)) : 0;

  const prev = key != null ? lastPct.get(key) : undefined;
  if (key != null) lastPct.set(key, pct);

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

  // Animate only when HP DROPPED since the last render of this key.
  const animate = prev !== undefined && pct < prev;

  if (animate) {
    const trail = document.createElement('div');
    trail.className = 'hp-bar__trail';

    // Start both bars at the OLD width, then move to the new one on the
    // next frames — double rAF so the starting width is committed first
    // (the element isn't in the document yet at build time).
    fill.style.width = `${prev}%`;
    trail.style.width = `${prev}%`;
    wrap.appendChild(trail);
    wrap.appendChild(fill);

    raf(() =>
      raf(() => {
        fill.style.width = `${pct}%`; // CSS transition: quick drain
        trail.style.width = `${pct}%`; // CSS transition: delayed catch-up
      }),
    );
  } else {
    fill.style.width = `${pct}%`;
    wrap.appendChild(fill);
  }

  return wrap;
}

/** Test helper: forget remembered percentages (challenge resets). */
export function resetHpBarCache() {
  lastPct.clear();
}