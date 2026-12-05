/**
 * Gym battle scenery — layered, gym-themed backdrop for the battle arena.
 *
 * One scene per gym specialty; the Pewter (Rock) gym gets a mountainous
 * rocky arena: a dusk sky with stars and a low sun glow, three parallax
 * ridge layers, a rock ledge under the enemy's feet, a foreground shelf
 * with boulders, crystals, and dry grass, drifting dust motes, a mist
 * band, and birds crossing the sky. Future gyms add SCENES entries.
 *
 * The combat platforms are NOT part of this backdrop: they are DOM
 * elements inside each sprite quadrant (see battleArena.js / the
 * .battle-platform styles) so they share the sprite's foot anchor and can
 * never drift out of alignment with the SVG's aspect-scaled geometry.
 *
 * Decorative contract (same rules as all animations):
 * - aria-hidden + pointer-events:none; the engine never waits on it.
 * - Every moving part lives behind prefers-reduced-motion: no-preference
 *   (CSS) or is skipped in JS (parallax / click dust via motionOK()).
 * - Looping animations are PHASE-SEEDED from a module epoch with negative
 *   animation-delay: the arena re-renders (and recreates this DOM) on
 *   every state change, and seeding keeps the loops reading continuous
 *   instead of restarting mid-fight.
 */

/** Module epoch: looping animations are seeded against this. */
const SCENE_EPOCH = performance.now();

/** Negative delay that resumes a D-ms loop at its current phase. */
function phaseSeed(durationMs) {
  const elapsed = performance.now() - SCENE_EPOCH;
  const phase = ((elapsed % durationMs) + durationMs) % durationMs;
  return phase === 0 ? '0ms' : `-${Math.round(phase)}ms`;
}

function motionOK() {
  return typeof matchMedia === 'function'
    ? !matchMedia('(prefers-reduced-motion: reduce)').matches
    : true;
}

/* -------------------- rock (Pewter) scene -------------------- */

/* Rocky contours use quadratic joints (not straight lines) so the ridges
   read as eroded rock rather than paper cutouts. */
const RIDGE_FAR =
  'M0,268 Q35,232 70,196 Q105,220 140,246 Q182,206 225,168 Q265,202 305,238 Q350,196 395,158 Q432,192 470,228 Q512,202 555,178 Q600,208 645,242 Q685,216 725,192 Q762,224 800,258 L800,450 0,450 Z';
const RIDGE_FAR_RIM =
  'M0,268 Q35,232 70,196 Q105,220 140,246 Q182,206 225,168 Q265,202 305,238 Q350,196 395,158 Q432,192 470,228 Q512,202 555,178 Q600,208 645,242 Q685,216 725,192 Q762,224 800,258';
const RIDGE_MID =
  'M0,318 Q48,284 95,252 Q135,276 175,300 Q220,264 265,232 Q308,264 350,296 Q398,258 445,222 Q488,256 530,290 Q575,264 620,240 Q668,268 715,298 Q758,274 800,252 L800,450 0,450 Z';
const RIDGE_NEAR =
  'M0,372 Q60,350 120,330 Q178,346 235,364 Q298,342 360,322 Q420,340 480,360 Q540,344 600,330 Q658,346 715,362 Q758,350 800,338 L800,450 0,450 Z';
const SHELF_RIM =
  'M0,372 Q60,350 120,330 Q178,346 235,364 Q298,342 360,322 Q420,340 480,360 Q540,344 600,330 Q658,346 715,362 Q758,350 800,338';
/* Rock ledge jutting out of the right ridge — the enemy's raised footing. */
const LEDGE =
  'M470,300 Q520,262 600,268 Q680,262 730,300 Q700,318 600,320 Q500,318 470,300 Z';
const LEDGE_RIM = 'M478,296 Q530,264 600,270 Q672,264 722,296';

const STARS = [
  [90, 60, 1.6],
  [210, 38, 1.2],
  [420, 72, 1.4],
  [560, 44, 1.1],
  [680, 86, 1.7],
  [760, 36, 1.2],
];

function rockScene() {
  const wrap = document.createElement('div');
  wrap.className = 'battle-scene__scenery';
  wrap.setAttribute('aria-hidden', 'true');

  const NS = 'http://www.w3.org/2000/svg';
  const svg = document.createElementNS(NS, 'svg');
  svg.setAttribute('viewBox', '0 0 800 450');
  svg.setAttribute('preserveAspectRatio', 'xMidYMax slice');
  svg.setAttribute('class', 'scene-svg');
  svg.innerHTML = `
    <defs>
      <linearGradient id="pbl-sky-rock" x1="0" y1="0" x2="0" y2="1">
        <stop offset="0" stop-color="#191424"/>
        <stop offset="0.4" stop-color="#2c2337"/>
        <stop offset="0.68" stop-color="#4a3542"/>
        <stop offset="0.88" stop-color="#7a5340"/>
        <stop offset="1" stop-color="#8f6a4a"/>
      </linearGradient>
      <radialGradient id="pbl-sun-rock" cx="0.5" cy="0.5" r="0.5">
        <stop offset="0" stop-color="#ffd9a8" stop-opacity="0.55"/>
        <stop offset="0.5" stop-color="#ff9e6e" stop-opacity="0.2"/>
        <stop offset="1" stop-color="#ff9e6e" stop-opacity="0"/>
      </radialGradient>
      <linearGradient id="pbl-crystal-rock" x1="0" y1="0" x2="0" y2="1">
        <stop offset="0" stop-color="#ffd9a8"/>
        <stop offset="0.55" stop-color="#e8a25e"/>
        <stop offset="1" stop-color="#b06a3a"/>
      </linearGradient>
      <!-- Atmospheric perspective: each ridge layer carries a vertical
           gradient (haze gathers at the base) instead of a flat fill. -->
      <linearGradient id="pbl-far-rock" x1="0" y1="0" x2="0" y2="1">
        <stop offset="0" stop-color="#3b3247"/>
        <stop offset="1" stop-color="#4a3d52"/>
      </linearGradient>
      <linearGradient id="pbl-mid-rock" x1="0" y1="0" x2="0" y2="1">
        <stop offset="0" stop-color="#2e2438"/>
        <stop offset="1" stop-color="#3a2c40"/>
      </linearGradient>
      <linearGradient id="pbl-near-rock" x1="0" y1="0" x2="0" y2="1">
        <stop offset="0" stop-color="#2a2130"/>
        <stop offset="1" stop-color="#191420"/>
      </linearGradient>
      <linearGradient id="pbl-ledge-rock" x1="0" y1="0" x2="0" y2="1">
        <stop offset="0" stop-color="#3a2f44"/>
        <stop offset="1" stop-color="#241c2c"/>
      </linearGradient>
      <radialGradient id="pbl-mist-rock" cx="0.5" cy="0.5" r="0.5">
        <stop offset="0" stop-color="#c9b8a8" stop-opacity="0.5"/>
        <stop offset="1" stop-color="#c9b8a8" stop-opacity="0"/>
      </radialGradient>
      <radialGradient id="pbl-vignette-rock" cx="0.5" cy="0.42" r="0.72">
        <stop offset="0" stop-color="#0a080e" stop-opacity="0"/>
        <stop offset="0.72" stop-color="#0a080e" stop-opacity="0"/>
        <stop offset="1" stop-color="#0a080e" stop-opacity="0.38"/>
      </radialGradient>
      <!-- Rock grain: a tiled speckle overlay kills the flat-vector look
           on the shelf and ledge without a costly turbulence filter. -->
      <pattern id="pbl-grain-rock" width="16" height="16" patternUnits="userSpaceOnUse">
        <circle cx="3" cy="4" r="0.8" fill="#000" opacity="0.35"/>
        <circle cx="11" cy="9" r="0.6" fill="#000" opacity="0.3"/>
        <circle cx="6" cy="13" r="0.7" fill="#fff" opacity="0.06"/>
        <circle cx="14" cy="2" r="0.5" fill="#fff" opacity="0.05"/>
      </pattern>
    </defs>

    <rect width="800" height="450" fill="url(#pbl-sky-rock)"/>
    <g class="scene-stars">
      ${STARS.map(([x, y, r], i) => `<circle class="scene-star" data-star="${i}" cx="${x}" cy="${y}" r="${r}" fill="#f2eee7"/>`).join('')}
    </g>
    <circle class="scene-sun" cx="330" cy="252" r="170" fill="url(#pbl-sun-rock)"/>
    <!-- Warm horizon glow pooling behind the far ridge. -->
    <ellipse cx="330" cy="300" rx="430" ry="95" fill="url(#pbl-sun-rock)" opacity="0.5"/>

    <g class="scene-layer" data-depth="3">
      <path d="${RIDGE_FAR}" fill="url(#pbl-far-rock)" opacity="0.95"/>
      <path d="${RIDGE_FAR_RIM}" fill="none" stroke="#7a6886" stroke-width="1.5" opacity="0.22"/>
    </g>
    <g class="scene-layer" data-depth="6">
      <path d="${RIDGE_MID}" fill="url(#pbl-mid-rock)"/>
      <path d="M265,232 l14,26 M265,232 l-10,22 M445,222 l12,24 M445,222 l-9,20 M620,240 l11,20"
        stroke="#57465e" stroke-width="1.5" opacity="0.3" fill="none"/>
    </g>
    <g class="scene-mist" data-mist>
      <ellipse cx="400" cy="260" rx="380" ry="20" fill="url(#pbl-mist-rock)" opacity="0.3"/>
      <ellipse cx="240" cy="330" rx="300" ry="26" fill="url(#pbl-mist-rock)" opacity="0.5"/>
      <ellipse cx="600" cy="352" rx="260" ry="22" fill="url(#pbl-mist-rock)" opacity="0.4"/>
    </g>
    <g class="scene-birds" data-birds>
      <path d="M150,92 q5,-6 10,0 q5,-6 10,0" stroke="#17141d" stroke-width="2" fill="none" opacity="0.8"/>
      <path d="M196,76 q4,-5 8,0 q4,-5 8,0" stroke="#17141d" stroke-width="2" fill="none" opacity="0.7"/>
      <path d="M238,98 q4,-5 8,0 q4,-5 8,0" stroke="#17141d" stroke-width="2" fill="none" opacity="0.6"/>
    </g>
    <g class="scene-layer" data-depth="10">
      <path d="${LEDGE}" fill="url(#pbl-ledge-rock)"/>
      <path d="${LEDGE}" fill="url(#pbl-grain-rock)" opacity="0.4"/>
      <path d="${LEDGE_RIM}" fill="none" stroke="#8a6a4a" stroke-width="1.5" opacity="0.3"/>
      <path d="${RIDGE_NEAR}" fill="url(#pbl-near-rock)"/>
      <path d="${RIDGE_NEAR}" fill="url(#pbl-grain-rock)" opacity="0.5"/>
      <path d="${SHELF_RIM}" fill="none" stroke="#8a6a4a" stroke-width="1.5" opacity="0.32"/>
      <path d="M60,400 q80,-10 160,-4 M300,412 q90,-12 180,-6 M520,398 q70,-8 140,-2"
        stroke="#3a2f3a" stroke-width="2" opacity="0.5" fill="none"/>
      <g>
        <ellipse cx="78" cy="402" rx="26" ry="14" fill="#2e2630"/>
        <ellipse cx="108" cy="394" rx="20" ry="12" fill="#332a34"/>
        <ellipse cx="92" cy="384" rx="12" ry="8" fill="#3a2f3a"/>
        <path d="M60,396 q18,-16 36,-10" stroke="#8a6a4a" stroke-width="1.5" fill="none" opacity="0.35"/>
      </g>
      <g>
        <ellipse cx="690" cy="394" rx="24" ry="13" fill="#2e2630"/>
        <ellipse cx="718" cy="386" rx="16" ry="10" fill="#332a34"/>
        <path d="M672,390 q16,-14 32,-8" stroke="#8a6a4a" stroke-width="1.5" fill="none" opacity="0.35"/>
      </g>
      <g>
        <polygon class="scene-crystal-glow" data-glow="0" points="270,378 285,330 300,378" fill="#ffb37a"/>
        <polygon points="278,378 285,336 292,378" fill="url(#pbl-crystal-rock)"/>
        <polygon points="268,378 274,352 280,378" fill="url(#pbl-crystal-rock)" opacity="0.85"/>
        <polygon points="292,378 297,356 302,378" fill="url(#pbl-crystal-rock)" opacity="0.85"/>
      </g>
      <g>
        <polygon class="scene-crystal-glow" data-glow="1" points="536,362 548,322 560,362" fill="#ffb37a"/>
        <polygon points="541,362 548,326 555,362" fill="url(#pbl-crystal-rock)"/>
        <polygon points="533,362 538,340 543,362" fill="url(#pbl-crystal-rock)" opacity="0.85"/>
      </g>
      <g>
        <polygon class="scene-crystal-glow" data-glow="2" points="424,396 432,368 440,396" fill="#ffb37a"/>
        <polygon points="427,396 432,372 437,396" fill="url(#pbl-crystal-rock)"/>
      </g>
      <path d="M150,368 q3,-12 6,0 M156,368 q3,-10 6,0 M350,340 q3,-11 6,0 M500,362 q3,-10 6,0 M660,352 q3,-11 6,0 M240,352 q3,-9 5,0"
        stroke="#6a5a3a" stroke-width="1.5" opacity="0.55" fill="none"/>
      <path d="M0,450 L0,398 Q34,368 74,392 Q104,376 128,402 L138,450 Z" fill="#1d1726"/>
      <path d="M800,450 L800,404 Q768,378 730,398 Q702,384 682,408 L672,450 Z" fill="#1d1726"/>
    </g>

    <!-- Vignette: a soft dark frame pulls the eye to the center of the
         stage (drawn over the backdrop, under the DOM platforms/sprites). -->
    <rect width="800" height="450" fill="url(#pbl-vignette-rock)"/>
  `;
  wrap.appendChild(svg);

  // Phase-seed the loops CSS cannot see ( stars, sun, glints, birds, mist).
  for (const star of wrap.querySelectorAll('[data-star]')) {
    const dur = 2.6 + Number(star.dataset.star) * 0.7;
    star.style.animationDuration = `${dur}s`;
    star.style.animationDelay = phaseSeed(dur * 1000);
  }
  const sun = wrap.querySelector('.scene-sun');
  if (sun) {
    sun.style.animationDuration = '7s';
    sun.style.animationDelay = phaseSeed(7000);
  }
  for (const glow of wrap.querySelectorAll('[data-glow]')) {
    const dur = 4 + Number(glow.dataset.glow) * 1.3;
    glow.style.animationDuration = `${dur}s`;
    glow.style.animationDelay = phaseSeed(dur * 1000);
  }
  const birds = wrap.querySelector('[data-birds]');
  if (birds) {
    birds.style.animationDuration = '55s';
    birds.style.animationDelay = phaseSeed(55000);
  }
  for (const mist of wrap.querySelectorAll('[data-mist]')) {
    mist.style.animationDuration = '46s';
    mist.style.animationDelay = phaseSeed(46_000);
  }

  // Dust motes: HTML overlays (easier to animate independently of the SVG).
  const MOTES = 7;
  for (let i = 0; i < MOTES; i++) {
    const mote = document.createElement('span');
    mote.className = 'scene-mote';
    const dur = 9 + (i % 4) * 2.5; // 9 / 11.5 / 14 / 16.5s
    mote.style.left = `${8 + i * 13}%`;
    mote.style.bottom = `${4 + (i % 3) * 9}%`;
    mote.style.animationDuration = `${dur}s`;
    mote.style.animationDelay = phaseSeed(dur * 1000);
    wrap.appendChild(mote);
  }

  return wrap;
}

const SCENES = { rock: rockScene };

/**
 * Build the backdrop for a gym specialty.
 * @param {string} specialty - e.g. 'rock' (lowercased gym specialty)
 * @returns {HTMLElement|null} null for unknown specialties (decorative only)
 */
export function gymSceneArt(specialty) {
  const build = SCENES[String(specialty ?? '').toLowerCase()];
  return build ? build() : null;
}

/* -------------------- parallax & click dust -------------------- */

/** Persistent across scene re-renders so hover depth never snaps to zero. */
let lastParallax = { x: 0, y: 0 };

/**
 * Wire cursor parallax on the depth layers of a scenery element. Layers
 * carry data-depth (px of travel at full cursor deflection); skipped
 * entirely under prefers-reduced-motion.
 */
export function attachSceneParallax(scene, scenery) {
  const layers = [...scenery.querySelectorAll('[data-depth]')];
  if (!layers.length) return;

  const apply = () => {
    for (const layer of layers) {
      const depth = Number(layer.dataset.depth) || 0;
      const x = (lastParallax.x * depth).toFixed(1);
      const y = (lastParallax.y * depth * 0.6).toFixed(1);
      layer.style.transform = `translate(${x}px, ${y}px)`;
    }
  };
  apply(); // restore the persisted offset across re-renders

  if (!motionOK()) return;

  scene.addEventListener('mousemove', (e) => {
    const r = scene.getBoundingClientRect();
    if (!r.width || !r.height) return;
    lastParallax.x = ((e.clientX - r.left) / r.width - 0.5) * 2;
    lastParallax.y = ((e.clientY - r.top) / r.height - 0.5) * 2;
    apply();
  });
  scene.addEventListener('pointerleave', () => {
    lastParallax.x = 0;
    lastParallax.y = 0;
    apply();
  });
}

/**
 * Click any bare spot of the battle scene and kick up a small dust puff at
 * the cursor — playful, decorative feedback using the same particle
 * vocabulary as the hit bursts. Gated behind prefers-reduced-motion.
 */
export function attachSceneClickDust(scene) {
  if (!motionOK()) return;
  scene.addEventListener('click', (e) => {
    const r = scene.getBoundingClientRect();
    if (!r.width || !r.height) return;
    const x = e.clientX - r.left;
    const y = e.clientY - r.top;
    for (let i = 0; i < 5; i++) {
      const p = document.createElement('span');
      p.className = 'dust-particle';
      p.style.left = `${x.toFixed(0)}px`;
      p.style.top = `${y.toFixed(0)}px`;
      p.style.setProperty('--dx', `${(Math.random() * 48 - 24).toFixed(0)}px`);
      p.style.setProperty('--dy', `${(-(10 + Math.random() * 30)).toFixed(0)}px`);
      p.style.setProperty('--dur', `${(0.35 + Math.random() * 0.25).toFixed(2)}s`);
      scene.appendChild(p);
      window.setTimeout(() => p.remove(), 700);
    }
  });
}
