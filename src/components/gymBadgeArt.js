/**
 * Gym badge art — original vector renditions of the badges a Gym Challenge
 * awards (spec §2.3: the Leader's badge is the route's reward).
 *
 * Rendered as inline SVG (not a sprite sheet) so the badge can carry the
 * animated treatments the UI uses (float + shine sweep) and stay crisp at
 * any size. Art is an original interpretation of each badge's in-game
 * look — stone-silver body with a rock-mountain emblem for the Boulder
 * Badge — not a rip of Nintendo artwork.
 *
 * Future gyms: add an entry to BADGE_ART keyed by the config's
 * `gym.badge` name; unknown names fall back to a neutral badge silhouette.
 */

/** Shared SVG defs: stone body, rock emblem, ambient glow. */
const STONE_DEFS = `
  <radialGradient id="pbl-badge-stone" cx="38%" cy="30%" r="85%">
    <stop offset="0%" stop-color="#eceef4"/>
    <stop offset="50%" stop-color="#b6bac6"/>
    <stop offset="100%" stop-color="#767b8a"/>
  </radialGradient>
  <linearGradient id="pbl-badge-rock" x1="0" y1="0" x2="0" y2="1">
    <stop offset="0%" stop-color="#9298a8"/>
    <stop offset="100%" stop-color="#454a59"/>
  </linearGradient>
  <radialGradient id="pbl-badge-glow" cx="50%" cy="50%" r="50%">
    <stop offset="0%" stop-color="#b8a038" stop-opacity="0.5"/>
    <stop offset="100%" stop-color="#b8a038" stop-opacity="0"/>
  </radialGradient>
`;

/** Boulder Badge — stone-silver disc with a jagged rock-mountain emblem. */
const BOULDER = `
  <circle cx="60" cy="60" r="58" fill="url(#pbl-badge-glow)"/>
  <circle cx="60" cy="60" r="46" fill="url(#pbl-badge-stone)"
          stroke="#565b6a" stroke-width="3"/>
  <circle cx="60" cy="60" r="40" fill="none" stroke="#ffffff"
          stroke-opacity="0.18" stroke-width="1.5"/>
  <path d="M28 80 L46 46 L56 62 L67 38 L92 80 Z" fill="url(#pbl-badge-rock)"
        stroke="#3a3e4d" stroke-width="2.5" stroke-linejoin="round"/>
  <path d="M67 38 L75 54 L66 59 L58 50 Z" fill="#aeb4c4" opacity="0.85"/>
  <path d="M26 82 L94 82" stroke="#3a3e4d" stroke-width="3.5"
        stroke-linecap="round"/>
`;

/** Neutral fallback badge — a plain rimmed disc. */
const NEUTRAL = `
  <circle cx="60" cy="60" r="58" fill="url(#pbl-badge-glow)"/>
  <circle cx="60" cy="60" r="46" fill="url(#pbl-badge-stone)"
          stroke="#565b6a" stroke-width="3"/>
  <circle cx="60" cy="60" r="24" fill="url(#pbl-badge-rock)"
          stroke="#3a3e4d" stroke-width="2.5"/>
`;

const BADGE_ART = {
  'Boulder Badge': BOULDER,
};

/**
 * Create the badge art element for a gym's reward badge.
 * @param {string} badgeName - e.g. 'Boulder Badge' (gym.gym.badge)
 * @returns {HTMLElement} .gym-badge wrapper (SVG + shine layer)
 */
export function gymBadgeArt(badgeName) {
  const wrap = document.createElement('div');
  wrap.className = 'gym-badge';

  const art = BADGE_ART[badgeName] ?? NEUTRAL;
  wrap.innerHTML = `
    <svg class="gym-badge__svg" viewBox="0 0 120 120" role="img"
         aria-label="${badgeName ?? 'Gym badge'}">
      <defs>${STONE_DEFS}</defs>
      ${art}
    </svg>
    <span class="gym-badge__shine" aria-hidden="true"></span>
  `;
  return wrap;
}
